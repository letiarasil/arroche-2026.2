import { db } from './firebase';
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { cancelTrailSubscription, deleteUserTrailData } from './trailService';
import { deleteUserStorageFiles } from './storageService';
import { clearStoredBankingInfo } from './guideService';

// Criar ou atualizar o perfil inicial do usuário
export const createUserProfile = async (userId, userData) => {
  const userRef = doc(db, 'users', userId);

  const payload = {
    name: userData.name || '',
    email: userData.email || '',
    avatarUrl: userData.avatarUrl || null,
    role: userData.role || 'hiker', // 'hiker' ou 'guide'
    savedTrails: userData.savedTrails || [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(userRef, payload, { merge: true });
  return { id: userId, ...payload };
};

// Obter dados do usuário pelo UID
export const getUserProfile = async (userId) => {
  if (!userId) return null;
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
};

// Atualizar dados parciais do perfil
export const updateUserProfile = async (userId, updateData) => {
  if (!userId) return;
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, {
    ...updateData,
    updatedAt: serverTimestamp(),
  });
};

// --- FUNÇÕES DE TRILHAS FAVORITAS / SALVAS ---

// Alternar o estado de salvo/favoritado no perfil do usuário
export const toggleSaveTrailInFirestore = async (userId, trailId, isCurrentlySaved) => {
  if (!userId || !trailId) return;

  const userRef = doc(db, 'users', userId);

  // Utiliza setDoc com merge: true para garantir a gravação mesmo se o documento não existir previamente
  await setDoc(
    userRef,
    {
      savedTrails: isCurrentlySaved ? arrayRemove(trailId) : arrayUnion(trailId),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
};

// Buscar a lista de IDs das trilhas salvas pelo usuário
export const getUserSavedTrailIds = async (userId) => {
  if (!userId) return [];
  const userProfile = await getUserProfile(userId);
  return userProfile?.savedTrails || [];
};

/**
 * Remove os dados associados à conta do usuário no Firestore, Storage e AsyncStorage.
 * Executado antes de excluir o usuário no Firebase Auth para manter a autenticação válida nas regras.
 */
export const deleteUserAccountData = async (userId) => {
  if (!userId) return;

  const withTimeout = (promise, ms = 5000) => {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Timeout na limpeza de dados')), ms);
      }),
    ]).finally(() => clearTimeout(timer));
  };

  const collectedStorageUrls = [];
  let enrolledTrails = [];

  // 1. Coleta dados do usuário (inscrições ativas e URLs de imagens)
  try {
    const userSnap = await getDoc(doc(db, 'users', userId));
    if (userSnap.exists()) {
      const userData = userSnap.data() || {};
      if (Array.isArray(userData.enrolledTrails)) {
        enrolledTrails = userData.enrolledTrails.map(String);
      }
      if (typeof userData.avatarUrl === 'string') collectedStorageUrls.push(userData.avatarUrl);
      if (typeof userData.avatar === 'string') collectedStorageUrls.push(userData.avatar);
    }
  } catch (err) {
    console.warn('Aviso ao ler perfil do usuário antes da exclusão:', err?.message);
  }

  // 2. Coleta URLs do perfil de guia (caso exista)
  try {
    const guideSnap = await getDoc(doc(db, 'guides', userId));
    if (guideSnap.exists()) {
      const guideData = guideSnap.data() || {};
      if (typeof guideData.avatar === 'string') collectedStorageUrls.push(guideData.avatar);
      if (typeof guideData.coverImage === 'string') collectedStorageUrls.push(guideData.coverImage);
      if (Array.isArray(guideData.sharedPhotos)) {
        guideData.sharedPhotos.forEach((p) => {
          if (typeof p?.image === 'string') collectedStorageUrls.push(p.image);
        });
      }
    }
  } catch (err) {
    console.warn('Aviso ao ler perfil do guia antes da exclusão:', err?.message);
  }

  // 3. Cancela inscrições ativas do usuário nas trilhas para liberar vagas
  if (enrolledTrails.length > 0) {
    await Promise.all(
      enrolledTrails.map((trailId) =>
        cancelTrailSubscription(trailId, userId).catch((err) => {
          console.warn(`Aviso ao cancelar inscrição na trilha ${trailId}:`, err?.message);
        })
      )
    );
  }

  // 4. Remove/desativa trilhas criadas pelo guia e coleta suas URLs de imagens
  try {
    const trailUrls = await withTimeout(deleteUserTrailData(userId), 6000);
    if (Array.isArray(trailUrls)) collectedStorageUrls.push(...trailUrls);
  } catch (err) {
    console.warn('Aviso ao remover trilhas do usuário:', err?.message);
  }

  // 5. Remove arquivos associados no Firebase Storage (pastas do usuário e URLs diretas)
  try {
    await withTimeout(deleteUserStorageFiles(userId, collectedStorageUrls), 6000);
  } catch (err) {
    console.warn('Aviso ao limpar arquivos do Storage:', err?.message);
  }

  // 6. Remove documentos de perfil do Firestore e dados locais em cache
  // Caso as regras de segurança publicadas ainda bloqueiem delete em users/guides,
  // faz fallback para limpar/anonimizar os campos do perfil antes de excluir no Auth.
  const removeOrAnonymizeDoc = async (docRef, anonymizedData) => {
    try {
      await deleteDoc(docRef);
    } catch (err) {
      if (err?.code === 'permission-denied') {
        await updateDoc(docRef, {
          ...anonymizedData,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else {
        throw err;
      }
    }
  };

  await Promise.all([
    removeOrAnonymizeDoc(doc(db, 'guides', userId), {
      name: '',
      displayName: '',
      phone: '',
      cadasturNumber: '',
      cadasturFormatted: '',
      isVerified: false,
      operatingCities: [],
      availableTrails: [],
      sharedPhotos: [],
    }).catch((err) => {
      console.warn('Aviso ao remover documento do guia no Firestore:', err?.message);
    }),
    removeOrAnonymizeDoc(doc(db, 'users', userId), {
      name: 'Conta excluída',
      email: '',
      phone: '',
      avatarUrl: null,
      savedTrails: [],
      enrolledTrails: [],
      role: 'deleted',
      profileType: 'deleted',
    }).catch((err) => {
      console.warn('Aviso ao remover documento do usuário no Firestore:', err?.message);
    }),
    clearStoredBankingInfo(userId),
  ]);
};
