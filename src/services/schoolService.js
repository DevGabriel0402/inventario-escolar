import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { logAudit } from './auditService.js';

const SCHOOL_REF = () => doc(db, 'school', 'config');

export async function getSchoolSettings() {
  const snap = await getDoc(SCHOOL_REF());
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveSchoolSettings(data) {
  const payload = {
    name: (data.name || '').trim(),
    responsible: (data.responsible || '').trim(),
    address: (data.address || '').trim(),
    phone: (data.phone || '').trim(),
    email: (data.email || '').trim(),
    updatedAt: serverTimestamp(),
    updatedBy: auth.currentUser?.uid || null,
  };
  await setDoc(SCHOOL_REF(), payload, { merge: true });
  await logAudit({
    action: 'UPDATE',
    entity: 'school',
    entityId: 'config',
    description: `Configurações da escola "${payload.name}" atualizadas.`,
  });
  return payload;
}
