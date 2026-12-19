import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  isAdminUser,
  OperationType,
  storage,
} from './firebase';
import {
  compressImageFile,
  detectKindFromUrl,
  MAX_MEDIA_ITEMS,
  sanitizeStorageFileName,
} from './mediaUtils';
import type {
  CivicReport,
  CoverMediaType,
  MediaKind,
  PromiseItem,
  PromiseStatus,
  ReportCategory,
  ReportContact,
  ReportMediaItem,
  ReportStatus,
} from '../types/civic';

function sanitizeId(): string {
  return doc(collection(db, 'reports')).id;
}

export interface DraftMediaAttachment {
  id: string;
  source: 'file' | 'link';
  kind: MediaKind;
  caption: string;
  file?: File;
  previewUrl: string;
  externalUrl?: string;
}

export async function fetchVerifiedReports(): Promise<CivicReport[]> {
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['verified', 'resolved']),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CivicReport, 'id'>) }));
  } catch {
    try {
      const qSimple = query(
        collection(db, path),
        where('status', 'in', ['verified', 'resolved']),
        limit(60),
      );
      const snap = await getDocs(qSimple);
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CivicReport, 'id'>),
      }));
      return rows.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function fetchMyReports(uid: string): Promise<CivicReport[]> {
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      where('authorUid', '==', uid),
      limit(40),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CivicReport, 'id'>),
    }));
    return rows.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllReportsForAdmin(): Promise<CivicReport[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CivicReport, 'id'>),
    }));
    return rows.sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchReportMedia(reportId: string): Promise<ReportMediaItem[]> {
  const path = `reports/${reportId}/media`;
  try {
    const q = query(
      collection(db, 'reports', reportId, 'media'),
      where('kind', 'in', ['image', 'video', 'link']),
      limit(MAX_MEDIA_ITEMS),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ReportMediaItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPromises(): Promise<PromiseItem[]> {
  const path = 'promises';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['not_started', 'in_progress', 'completed']),
      limit(50),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PromiseItem, 'id'>),
    }));
    return rows.sort((a, b) => {
      const ta = a.updatedAt?.toMillis?.() ?? 0;
      const tb = b.updatedAt?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function uploadMediaFileToStorage(
  reportId: string,
  mediaId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; storagePath: string; mimeType: string }> {
  const preparedFile = file.type.startsWith('image/')
    ? await compressImageFile(file)
    : file;
  const safeName = sanitizeStorageFileName(preparedFile.name);
  const path = `reports/${reportId}/${mediaId}_${safeName}`;
  const targetRef = storageRef(storage, path);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(targetRef, preparedFile, {
      contentType: preparedFile.type || 'application/octet-stream',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        const code = (error as { code?: string }).code ?? '';
        if (
          code === 'storage/unauthorized' ||
          code === 'storage/unauthenticated' ||
          code === 'storage/bucket-not-found'
        ) {
          reject(
            new Error(
              'ফাইল আপলোড সেবা এখন সক্রিয় নেই। অনুগ্রহ করে YouTube বা Google Drive লিংক হিসেবে ছবি/ভিডিও যুক্ত করুন (অথবা অ্যাডমিনকে Firebase Storage সক্রিয় করতে বলুন)।',
            ),
          );
          return;
        }
        reject(new Error('ফাইল আপলোড সম্পন্ন হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({
            url,
            storagePath: path,
            mimeType: preparedFile.type || 'application/octet-stream',
          });
        } catch {
          reject(new Error('আপলোড করা ফাইলের লিংক পাওয়া যায়নি। আবার চেষ্টা করুন।'));
        }
      },
    );
  });
}

export interface SubmitReportInput {
  category: ReportCategory;
  title: string;
  district: string;
  area: string;
  details: string;
  mediaItems: DraftMediaAttachment[];
  lat: number;
  lng: number;
  locationLabel: string;
  realName: string;
  contactInfo: string;
  isAnonymous: boolean;
  onUploadProgress?: (itemId: string, percent: number) => void;
}

export async function submitReport(input: SubmitReportInput): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('রিপোর্ট জমা দিতে অনুগ্রহ করে যাচাইকৃত Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।');
  }

  const reportId = sanitizeId();
  const reportRef = doc(db, 'reports', reportId);
  const contactRef = doc(db, 'reports', reportId, 'private', 'contact');

  const safeTitle = input.title.trim().slice(0, 140);
  const safeDistrict = input.district.trim().slice(0, 80);
  const safeArea = input.area.trim().slice(0, 120);
  const safeDetails = input.details.trim().slice(0, 2000);
  const safeLocationLabel = input.locationLabel.trim().slice(0, 200);
  const safeRealName = input.realName.trim().slice(0, 100);
  const safeContactInfo = input.contactInfo.trim().slice(0, 180);

  const publicDisplayName = input.isAnonymous
    ? 'নাম প্রকাশে অনিচ্ছুক'
    : (safeRealName || 'নাগরিক').slice(0, 100);

  const boundedItems = input.mediaItems.slice(0, MAX_MEDIA_ITEMS);
  const uploadedMedia: Array<{
    id: string;
    kind: MediaKind;
    url: string;
    caption: string;
    mimeType: string;
    storagePath: string;
  }> = [];

  for (const item of boundedItems) {
    const mediaId = sanitizeId();
    if (item.source === 'file' && item.file) {
      const result = await uploadMediaFileToStorage(
        reportId,
        mediaId,
        item.file,
        (percent) => input.onUploadProgress?.(item.id, percent),
      );
      uploadedMedia.push({
        id: mediaId,
        kind: item.kind,
        url: result.url.slice(0, 1000),
        caption: item.caption.trim().slice(0, 160),
        mimeType: result.mimeType.slice(0, 80),
        storagePath: result.storagePath.slice(0, 300),
      });
    } else if (item.source === 'link' && item.externalUrl) {
      const cleanUrl = item.externalUrl.trim().slice(0, 1000);
      uploadedMedia.push({
        id: mediaId,
        kind: detectKindFromUrl(cleanUrl),
        url: cleanUrl,
        caption: item.caption.trim().slice(0, 160),
        mimeType: '',
        storagePath: '',
      });
    }
  }

  const cover = uploadedMedia[0] ?? null;
  const coverUrl = cover ? cover.url : '';
  const coverType: CoverMediaType = cover ? cover.kind : 'none';

  try {
    const batch = writeBatch(db);
    batch.set(reportRef, {
      category: input.category,
      title: safeTitle,
      district: safeDistrict,
      area: safeArea,
      details: safeDetails,
      mediaUrl: coverUrl,
      mediaType: coverType,
      mediaCount: uploadedMedia.length,
      lat: Number(input.lat),
      lng: Number(input.lng),
      locationLabel: safeLocationLabel,
      authorUid: user.uid,
      authorDisplayName: publicDisplayName,
      isAnonymous: input.isAnonymous,
      status: 'pending' as ReportStatus,
      supportCount: 0,
      isSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const media of uploadedMedia) {
      batch.set(doc(db, 'reports', reportId, 'media', media.id), {
        kind: media.kind,
        url: media.url,
        caption: media.caption,
        mimeType: media.mimeType,
        storagePath: media.storagePath,
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }

    if (safeRealName || safeContactInfo) {
      batch.set(contactRef, {
        authorUid: user.uid,
        realName: safeRealName,
        contactInfo: safeContactInfo,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${reportId}`);
  }
}

export async function fetchReportContact(
  reportId: string,
): Promise<ReportContact | null> {
  const path = `reports/${reportId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'reports', reportId, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as ReportContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upvoteReport(reportId: string): Promise<'added' | 'already_voted'> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('সমর্থন জানাতে অনুগ্রহ করে সাইন ইন করুন।');
  }

  const voteRef = doc(db, 'reports', reportId, 'votes', user.uid);
  const reportRef = doc(db, 'reports', reportId);

  try {
    const existingVote = await getDoc(voteRef);
    if (existingVote.exists()) {
      return 'already_voted';
    }

    const batch = writeBatch(db);
    batch.set(voteRef, {
      userId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reportRef, {
      supportCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return 'added';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reports/${reportId}/votes/${user.uid}`);
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'resolved') {
      payload.resolvedAt = serverTimestamp();
    }
    await updateDoc(doc(db, 'reports', reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveReportWithNote(
  reportId: string,
  resolutionNote: string,
  resolutionSourceUrl: string,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'resolved' as ReportStatus,
      resolutionNote: resolutionNote.trim().slice(0, 800),
      resolutionSourceUrl: resolutionSourceUrl.trim().slice(0, 1000),
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReportById(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreatePromiseInput {
  title: string;
  department: string;
  status: PromiseStatus;
  sourceUrl: string;
  notes: string;
}

export async function createPromise(input: CreatePromiseInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('সাইন ইন প্রয়োজন।');
  }
  const promiseId = doc(collection(db, 'promises')).id;
  const path = `promises/${promiseId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'promises', promiseId), {
      title: input.title.trim().slice(0, 200),
      department: input.department.trim().slice(0, 80),
      status: input.status,
      sourceUrl: input.sourceUrl.trim().slice(0, 500),
      notes: input.notes.trim().slice(0, 600),
      isSample: false,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return promiseId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePromiseStatus(
  promiseId: string,
  status: PromiseStatus,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('সাইন ইন প্রয়োজন।');
  }
  const path = `promises/${promiseId}`;
  try {
    await updateDoc(doc(db, 'promises', promiseId), {
      status,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePromiseById(promiseId: string): Promise<void> {
  const path = `promises/${promiseId}`;
  try {
    await deleteDoc(doc(db, 'promises', promiseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadSampleCivicData(): Promise<{ addedCount: number }> {
  const user = auth.currentUser;
  if (!isAdminUser(user) || !user) {
    throw new Error('অ্যাডমিন লগইন প্রয়োজন।');
  }

  const samplePromises: Array<{
    id: string;
    title: string;
    department: string;
    status: PromiseStatus;
    notes: string;
  }> = [
    {
      id: 'sample_promise_health',
      title: 'নমুনা: সরকারি হাসপাতালে ওষুধ সরবরাহ নিশ্চিতকরণ',
      department: 'স্বাস্থ্য দপ্তর',
      status: 'in_progress',
      notes: 'এটি একটি নমুনা প্রতিশ্রুতি। আসল তথ্য ও সূত্র যাচাই করে হালনাগাদ করুন।',
    },
    {
      id: 'sample_promise_edu',
      title: 'নমুনা: শূন্য শিক্ষক পদে স্বচ্ছ নিয়োগ',
      department: 'শিক্ষা দপ্তর',
      status: 'not_started',
      notes: 'এটি একটি নমুনা প্রতিশ্রুতি। যাচাইকৃত সরকারি নথি যুক্ত করুন।',
    },
    {
      id: 'sample_promise_road',
      title: 'নমুনা: গ্রামীণ সংযোগ রাস্তা মেরামত',
      department: 'পূর্ত ও পঞ্চায়েত',
      status: 'completed',
      notes: 'এটি একটি নমুনা প্রতিশ্রুতি। স্থানীয় তদারকির পর অবস্থা পরিবর্তনযোগ্য।',
    },
  ];

  const sampleReports: Array<{
    id: string;
    category: ReportCategory;
    title: string;
    district: string;
    area: string;
    details: string;
    lat: number;
    lng: number;
  }> = [
    {
      id: 'sample_report_health',
      category: 'স্বাস্থ্য ব্যবস্থা',
      title: 'নমুনা: গ্রামীণ স্বাস্থ্যকেন্দ্রে চিকিৎসকের অভাব',
      district: 'নমুনা জেলা (কলকাতা অঞ্চল)',
      area: 'নমুনা এলাকা',
      details: 'এটি প্রদর্শনের জন্য একটি নমুনা রিপোর্ট। নাগরিকরা ম্যাপে সঠিক স্থান নির্বাচন করে প্রকৃত তথ্য, ছবি ও ভিডিও জমা দেবেন।',
      lat: 22.5726,
      lng: 88.3639,
    },
    {
      id: 'sample_report_edu',
      category: 'শিক্ষা ব্যবস্থা',
      title: 'নমুনা: বিদ্যালয়ে বিষয়ভিত্তিক শিক্ষকের শূন্যপদ',
      district: 'নমুনা জেলা (হাওড়া অঞ্চল)',
      area: 'নমুনা এলাকা',
      details: 'এটি প্রদর্শনের জন্য একটি নমুনা রিপোর্ট। প্রকৃত রিপোর্ট যাচাইয়ের পর সবার জন্য প্রকাশিত হয়।',
      lat: 22.5958,
      lng: 88.2636,
    },
    {
      id: 'sample_report_infra',
      category: 'অন্যান্য',
      title: 'নমুনা: পানীয় জল সরবরাহে অনিয়ম',
      district: 'নমুনা জেলা (হুগলি অঞ্চল)',
      area: 'নমুনা এলাকা',
      details: 'এটি প্রদর্শনের জন্য একটি নমুনা রিপোর্ট। এলাকার বাস্তব সমস্যা ও ছবি/ভিডিও প্রমাণ যুক্ত করা যাবে।',
      lat: 22.9012,
      lng: 88.3899,
    },
  ];

  const path = 'reports & promises (sample batch)';
  try {
    const [promiseSnaps, reportSnaps] = await Promise.all([
      Promise.all(samplePromises.map((p) => getDoc(doc(db, 'promises', p.id)))),
      Promise.all(sampleReports.map((r) => getDoc(doc(db, 'reports', r.id)))),
    ]);

    const batch = writeBatch(db);
    let addedCount = 0;

    samplePromises.forEach((p, idx) => {
      if (promiseSnaps[idx].exists()) return;
      addedCount += 1;
      batch.set(doc(db, 'promises', p.id), {
        title: p.title,
        department: p.department,
        status: p.status,
        sourceUrl: '',
        notes: p.notes,
        isSample: true,
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    sampleReports.forEach((r, idx) => {
      if (reportSnaps[idx].exists()) return;
      addedCount += 1;
      batch.set(doc(db, 'reports', r.id), {
        category: r.category,
        title: r.title,
        district: r.district,
        area: r.area,
        details: r.details,
        mediaUrl: '',
        mediaType: 'none',
        mediaCount: 0,
        lat: r.lat,
        lng: r.lng,
        locationLabel: `${r.district}`,
        authorUid: user.uid,
        authorDisplayName: 'নমুনা তথ্য',
        isAnonymous: false,
        status: 'verified' as ReportStatus,
        supportCount: 0,
        isSample: true,
        createdAt: serverTimestamp() as unknown as Timestamp,
        updatedAt: serverTimestamp() as unknown as Timestamp,
      });
    });

    if (addedCount > 0) {
      await batch.commit();
    }
    return { addedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
