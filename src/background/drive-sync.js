/**
 * Google Drive sync helper for ReadEasily saved/mastered vocabularies.
 * Uses Drive API v3 (drive.file scope) with OAuth2 token from chrome.identity.getAuthToken.
 */

export const DRIVE_FILE_NAME = 'readeasily-vocabularies.json';

export async function findDriveFileId(accessToken, fetchImpl = fetch) {
  const q = encodeURIComponent(`name = '${DRIVE_FILE_NAME}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&spaces=drive`;
  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    throw new Error(`Drive search failed (${res.status})`);
  }
  const data = await res.json();
  return data.files && data.files[0] ? data.files[0].id : null;
}

export async function uploadVocabulariesToDrive({ accessToken, words, fetchImpl = fetch }) {
  const payload = JSON.stringify(
    {
      app: 'ReadEasily',
      updatedAt: new Date().toISOString(),
      count: words.length,
      masteredWords: words
    },
    null,
    2
  );

  const existingId = await findDriveFileId(accessToken, fetchImpl);
  const boundary = 'readeasily_drive_boundary';
  const metadata = JSON.stringify({
    name: DRIVE_FILE_NAME,
    mimeType: 'application/json'
  });

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${payload}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetchImpl(url, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Drive upload failed (${res.status}): ${errText.slice(0, 120)}`);
  }

  return await res.json();
}

export async function downloadVocabulariesFromDrive({ accessToken, fetchImpl = fetch }) {
  const fileId = await findDriveFileId(accessToken, fetchImpl);
  if (!fileId) {
    return null;
  }
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data?.masteredWords) ? data.masteredWords : [];
}
