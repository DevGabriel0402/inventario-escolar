import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, firebaseConfig } from './firebase.js';
import { logAudit } from './auditService.js';

const COL = 'users';

/**
 * Busca o perfil em /users/{uid}. Se o usuário existir no Firebase Authentication
 * mas ainda não tiver documento em /users, cria o perfil automaticamente no 1º acesso.
 */
export async function ensureUserProfile(firebaseUser) {
  const existing = await getUserProfile(firebaseUser.uid);
  if (existing) return existing;

  const email = (firebaseUser.email || '').trim().toLowerCase();
  const fallbackName = firebaseUser.displayName?.trim() || email.split('@')[0] || 'Usuário';
  const payload = {
    uid: firebaseUser.uid,
    name: fallbackName,
    email,
    role: 'admin',
    active: true,
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, COL, firebaseUser.uid), payload);
  return { id: firebaseUser.uid, ...payload };
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await ensureUserProfile(cred.user);
  if (!profile.active) {
    await signOut(auth);
    throw new Error('Seu acesso está inativo. Contate o administrador da escola.');
  }
  return { user: cred.user, profile };
}

export async function logoutUser() {
  await signOut(auth);
}

export async function resetUserPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, COL, uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listUsers() {
  const q = query(collection(db, COL), orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Cria novo usuário no Firebase Auth + documento em /users/{uid}.
 * Usa uma instância secundária temporária do Firebase App para não desconectar
 * o administrador atual (funciona 100% no plano gratuito Spark).
 */
export async function createManagedUser({ name, email, password, role }) {
  const tempName = `educontrol-create-user-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, tempName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
    const newUid = cred.user.uid;
    await signOut(secondaryAuth);

    const payload = {
      uid: newUid,
      name: cleanName,
      email: cleanEmail,
      role: role === 'admin' ? 'admin' : 'consulta',
      active: true,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, COL, newUid), payload);
    await logAudit({
      action: 'CREATE',
      entity: 'users',
      entityId: newUid,
      description: `Usuário "${cleanName}" (${cleanEmail}) cadastrado com perfil ${payload.role}.`,
    });
    return { id: newUid, ...payload };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function updateManagedUser(uid, { name, role, active }) {
  const ref = doc(db, COL, uid);
  const current = await getDoc(ref);
  if (!current.exists()) throw new Error('Usuário não encontrado.');
  const data = current.data();

  const updated = {
    uid: data.uid || uid,
    email: data.email,
    name: name.trim(),
    role: role === 'admin' ? 'admin' : 'consulta',
    active: Boolean(active),
    updatedAt: serverTimestamp(),
  };

  await updateDoc(ref, updated);
  await logAudit({
    action: 'UPDATE',
    entity: 'users',
    entityId: uid,
    description: `Usuário "${updated.name}" atualizado (perfil: ${updated.role}, ativo: ${updated.active ? 'sim' : 'não'}).`,
  });
  return { id: uid, ...data, ...updated };
}
