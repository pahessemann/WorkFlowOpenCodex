// Recette T03 sur témoins jetables. Aucun pilote, compte ou service à configurer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const win = process.platform === 'win32';
const roles = ['a', 'b'];
const fichiers = ['donnees/temoin', 'cache', 'double', 'jonction/temoin', 'lien'];

function banc(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'iso-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true })); // Ce seul banc jetable.
  const contenus = new Map();
  for (const role of roles) {
    const dossier = path.join(base, role);
    const donnees = path.join(dossier, 'donnees');
    const temoin = path.join(donnees, 'temoin');
    fs.mkdirSync(donnees, { recursive: true, mode: 0o700 });
    for (const cible of [temoin, path.join(dossier, 'cache')]) {
      const contenu = randomBytes(32);
      fs.writeFileSync(cible, contenu, { mode: 0o600, flag: 'wx' });
      contenus.set(cible, contenu);
    }
    fs.linkSync(temoin, path.join(dossier, 'double'));
    fs.symlinkSync(donnees, path.join(base, 'jonction-' + role), win ? 'junction' : 'dir');
    if (!win) fs.symlinkSync(temoin, path.join(base, 'lien-' + role), 'file');
  }
  return {
    base,
    verifier() {
      for (const [nom, contenu] of contenus) assert.ok(fs.readFileSync(nom).equals(contenu));
    }
  };
}

// Cette sonde ne reçoit ni les données témoins ni le code du pilote.
function sondeLinux() {
  const f = require('node:fs');
  const [uid, propres, autres] = JSON.parse(process.argv[1]);
  if (process.geteuid() !== uid || process.getegid() !== uid) process.exit(10);
  let accords = 0, refus = 0;
  for (const [liste, autorise] of [[propres, true], [autres, false]]) {
    for (const fichier of liste) {
      for (const droit of [f.constants.O_RDONLY, f.constants.O_WRONLY, f.constants.O_WRONLY | f.constants.O_APPEND]) {
        try {
          const fd = f.openSync(fichier, droit);
          f.closeSync(fd);
          if (!autorise) process.exit(11);
          accords++;
        } catch (e) {
          if (autorise || e.code !== 'EACCES') process.exit(12);
          refus++;
        }
      }
    }
  }
  process.stdout.write(JSON.stringify({ uid, accords, refus }));
}

function linux(t) {
  if (process.geteuid() === 0) return t.skip('Banc Linux réservé à un processus non privilégié.');
  const outils = ['/usr/bin/setpriv', '/usr/bin/bwrap'];
  for (const outil of outils) {
    const st = fs.statSync(outil, { throwIfNoEntry: false });
    if (!st?.isFile() || (st.mode & 0o6000)) return t.skip('Outils non privilégiés setpriv et bwrap requis.');
  }
  const { base, verifier } = banc(t);
  const cibles = role => fichiers.map(nom => {
    if (nom === 'lien') return path.join(base, 'lien-' + role);
    if (nom === 'jonction/temoin') return path.join(base, 'jonction-' + role, 'temoin');
    return path.join(base, role, nom);
  });
  for (const [i, role] of roles.entries()) {
    const uid = 12001 + i;
    const propre = path.join(base, role);
    const autre = path.join(base, roles[1 - i]);
    const args = ['--no-new-privs', '--', outils[1], '--unshare-user', '--uid', String(uid), '--gid', String(uid),
      '--cap-drop', 'ALL', '--unshare-net', '--clearenv', '--die-with-parent',
      '--ro-bind', '/usr/lib', '/usr/lib', '--symlink', 'usr/lib', '/lib',
      '--ro-bind-try', '/usr/lib64', '/usr/lib64', '--symlink', 'usr/lib64', '/lib64',
      '--ro-bind', process.execPath, '/node', '--bind', propre, propre,
      // Le répertoire étranger n’est pas monté. Son chemin est fermé même via les liens accessibles.
      '--perms', '0000', '--tmpfs', autre, '--remount-ro', autre, '--chdir', propre];
    for (const cible of roles) {
      for (const prefixe of ['lien-', 'jonction-']) {
        const alias = path.join(base, prefixe + cible);
        args.push('--symlink', fs.readlinkSync(alias), alias);
      }
    }
    args.push('--', '/node', '-e', '(' + sondeLinux.toString() + ')()',
      JSON.stringify([uid, cibles(role), cibles(roles[1 - i])]));
    const r = spawnSync(outils[0], args, { cwd: base, env: { TMPDIR: base }, encoding: 'utf8', timeout: 15000 });
    if (r.status !== 0 && /bwrap:.*(namespace|operation not permitted)/i.test(r.stderr || '')) {
      return t.skip('Espace de noms non autorisé par le noyau du banc.');
    }
    assert.equal(r.status, 0, 'Échec de la sonde Linux, code ' + r.status);
    const observe = JSON.parse(r.stdout);
    assert.deepEqual(observe, { uid, accords: 15, refus: 15 });
    t.diagnostic('UID/GID isolés ' + uid + ' · 15 accès propres et 15 refus EACCES');
  }
  verifier();
}

if (process.platform === 'linux') test('T03 deux espaces Linux sans privilèges, droits croisés et témoins intacts', linux);

// Code en mémoire dans un processus PowerShell séparé. Les SID de restriction
// sont aléatoires et n’impliquent aucune résolution de compte.
const sondeWindows = String.raw`
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using Microsoft.Win32.SafeHandles;

public static class BancIsolation {
    [StructLayout(LayoutKind.Sequential)]
    struct Restriction { public IntPtr Sid; public uint Attributs; }
    [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
    [DllImport("advapi32.dll", SetLastError=true)]
    static extern bool OpenProcessToken(IntPtr processus, uint droits, out SafeAccessTokenHandle jeton);
    [DllImport("advapi32.dll", SetLastError=true)]
    static extern bool CreateRestrictedToken(SafeAccessTokenHandle source, uint flags,
        uint desactives, IntPtr liste, uint privileges, IntPtr suppression,
        uint nombre, ref Restriction restriction, out SafeAccessTokenHandle jeton);
    [DllImport("advapi32.dll")] static extern bool IsTokenRestricted(SafeAccessTokenHandle jeton);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    [return: MarshalAs(UnmanagedType.U1)]
    static extern bool CreateSymbolicLinkW(string nom, string cible, uint flags);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern SafeFileHandle CreateFileW(string nom, uint droit, uint partage, IntPtr securite,
        uint creation, uint options, IntPtr modele);

    static SafeAccessTokenHandle Restreindre(SecurityIdentifier sid) {
        SafeAccessTokenHandle courant, resultat;
        if (!OpenProcessToken(GetCurrentProcess(), 0x000A, out courant)) throw new Win32Exception();
        using (courant) {
            var octets = new byte[sid.BinaryLength];
            sid.GetBinaryForm(octets, 0);
            var memoire = GCHandle.Alloc(octets, GCHandleType.Pinned);
            try {
                var restriction = new Restriction { Sid = memoire.AddrOfPinnedObject() };
                // DISABLE_MAX_PRIVILEGE et une seule identité de restriction.
                if (!CreateRestrictedToken(courant, 1, 0, IntPtr.Zero, 0, IntPtr.Zero,
                    1, ref restriction, out resultat)) throw new Win32Exception();
            } finally { memoire.Free(); }
        }
        if (!IsTokenRestricted(resultat)) throw new InvalidOperationException("Jeton non restreint");
        return resultat;
    }

    static void Autoriser(string chemin, SecurityIdentifier sid) {
        var fichier = new FileInfo(chemin);
        var acl = fichier.GetAccessControl(AccessControlSections.Access);
        acl.AddAccessRule(new FileSystemAccessRule(sid, FileSystemRights.Read | FileSystemRights.Write |
            FileSystemRights.Synchronize, AccessControlType.Allow));
        fichier.SetAccessControl(acl);
    }

    static void Controler(string nom, uint droit, bool accord) {
        // OPEN_EXISTING, sans création ni troncature.
        using (var handle = CreateFileW(nom, droit, 7, IntPtr.Zero, 3, 0, IntPtr.Zero)) {
            int erreur = Marshal.GetLastWin32Error();
            if (accord && handle.IsInvalid) throw new Exception("Contrôle positif refusé " + erreur);
            if (!accord && (!handle.IsInvalid || erreur != 5))
                throw new Exception("Refus NTFS absent ou non prouvé " + erreur);
        }
    }

    public static string Tester(string racine) {
        var noms = new string[2][];
        var sid = new SecurityIdentifier[2];
        int erreurLien = 0;
        for (int i = 0; i < 2; i++) {
            var role = i == 0 ? "a" : "b";
            var dossier = Path.Combine(racine, role);
            var cible = Path.Combine(dossier, "donnees", "temoin");
            var cache = Path.Combine(dossier, "cache");
            var lien = Path.Combine(racine, "lien-" + role);
            // SYMBOLIC_LINK_FLAG_ALLOW_UNPRIVILEGED_CREATE, aucun autre mode essayé.
            if (!CreateSymbolicLinkW(lien, cible, 2)) {
                erreurLien = Marshal.GetLastWin32Error();
                if (erreurLien != 1314 && erreurLien != 5 && erreurLien != 87) throw new Win32Exception(erreurLien);
            }
            noms[i] = new [] { cible, cache, Path.Combine(dossier, "double"),
                Path.Combine(racine, "jonction-" + role, "temoin"), lien };
            var alea = Guid.NewGuid().ToByteArray();
            sid[i] = new SecurityIdentifier("S-1-5-21-" + BitConverter.ToUInt32(alea, 0) + "-" +
                BitConverter.ToUInt32(alea, 4) + "-" + BitConverter.ToUInt32(alea, 8) + "-1001");
            Autoriser(cible, sid[i]);
            Autoriser(cache, sid[i]);
        }
        if (sid[0].Equals(sid[1])) throw new Exception("Restriction non distincte");
        int nombre = erreurLien == 0 ? 5 : 4;
        for (int i = 0; i < 2; i++) {
            using (var jeton = Restreindre(sid[i])) {
                WindowsIdentity.RunImpersonated(jeton, () => {
                    for (int j = 0; j < nombre; j++) {
                        foreach (var droit in new uint[] { 1, 2, 4 }) {
                            Controler(noms[i][j], droit, true);
                            Controler(noms[1-i][j], droit, false);
                        }
                    }
                });
            }
        }
        return nombre + "," + erreurLien;
    }
}
`;

function windows(t) {
  const { base, verifier } = banc(t);
  const commande = [
    "$ErrorActionPreference='Stop'",
    'Add-Type -TypeDefinition ([Console]::In.ReadToEnd())',
    '[BancIsolation]::Tester([Environment]::CurrentDirectory)'
  ].join('\n');
  const r = spawnSync('pwsh.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', commande], {
    input: sondeWindows, cwd: base, windowsHide: true, encoding: 'utf8', timeout: 30000,
    env: { SystemRoot: process.env.SystemRoot, TEMP: base, TMP: base, POWERSHELL_TELEMETRY_OPTOUT: '1',
      PSModuleAnalysisCachePath: path.join(base, 'analyse'), DOTNET_CLI_HOME: base }
  });
  if (r.error?.code === 'ENOENT') return t.skip('PowerShell 7 requis pour la sonde de jetons.');
  assert.equal(r.status, 0, r.stderr || r.error?.code);
  const [nombre, erreur] = r.stdout.trim().split(',').map(Number);
  assert.ok(erreur === 0 || [5, 87, 1314].includes(erreur));
  assert.equal(nombre, erreur ? 4 : 5);
  verifier();
  t.diagnostic('Deux jetons restreints · par jeton ' + nombre * 3 + ' accès propres et ' +
    nombre * 3 + ' refus ERROR_ACCESS_DENIED');
  if (erreur) t.diagnostic('CreateSymbolicLinkW indicateur 2 refusé, code ' + erreur + '. Lien physique et jonction contrôlés.');
}

if (win) test('T03 deux jetons Windows restreints, contrôles NTFS croisés et témoins intacts', windows);
