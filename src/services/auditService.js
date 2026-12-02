import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';

const COL = 'auditLogs';

/** Registra operação relevante na coleção auditLogs (imutável). */
export async function logAudit({ action, entity, entityId = '', description = '' }) {
  const userId = auth.currentUser?.uid;
  if (!userId) return;
  try {
    await addDoc(collection(db, COL), {
      userId,
      action,
      entity,
      entityId: String(entityId || ''),
      description: String(description || '').slice(0, 1000),
      timestamp: serverTimestamp(),
    });
  } catch {
    // Auditoria não deve bloquear o fluxo principal caso falhe por rede
  }
}

export async function listAuditLogs(max = 50) {
  const q = query(collection(db, COL), orderBy('timestamp', 'desc'), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
