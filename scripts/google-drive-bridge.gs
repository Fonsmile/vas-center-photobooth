/**
 * VAS CENTER™ PHOTO BOOTH — Google Drive Storage Bridge (Google Apps Script)
 * -------------------------------------------------------------------------
 * วิธีติดตั้ง (ใช้เวลาเพียง 1 นาที ฟรี 100% และโทเคนไม่หมดอายุระหว่างงาน):
 * 1. เปิด https://script.google.com ด้วยบัญชี Google Drive ของคลินิก
 * 2. กด "New Project" ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดไฟล์นี้ลงไป
 * 3. กดปุ่ม "Deploy" (มุมขวาบน) -> "New deployment"
 * 4. เลือกชนิด (Select type) เป็น "Web app":
 *    - Execute as: "Me" (บัญชี Google Drive ของคลินิก)
 *    - Who has access: "Anyone"
 * 5. กด Deploy แล้วคัดลอก Web App URL (https://script.google.com/macros/s/.../exec)
 *    ไปใส่ใน Cloudflare Pages -> Settings -> Environment Variables ชื่อ GDRIVE_BRIDGE_URL
 */

const ROOT_FOLDER_NAME = 'VAS_PhotoBooth';

function getOrCreateRootFolder() {
  const iter = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  if (iter.hasNext()) return iter.next();
  return DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const sessionId = String(body.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sessionId || !body.jpgBase64 || !body.gifBase64) {
      return jsonOut({ ok: false, error: 'Missing required fields' });
    }

    const root = getOrCreateRootFolder();
    const sessionFolder = root.createFolder(sessionId);

    const jpgBlob = Utilities.newBlob(Utilities.base64Decode(body.jpgBase64), 'image/jpeg', sessionId + '.jpg');
    const gifBlob = Utilities.newBlob(Utilities.base64Decode(body.gifBase64), 'image/gif', sessionId + '.gif');

    const jpgFile = sessionFolder.createFile(jpgBlob);
    const gifFile = sessionFolder.createFile(gifBlob);

    sessionFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    jpgFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    gifFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return jsonOut({
      ok: true,
      status: 'ready',
      sessionId: sessionId,
      folderId: sessionFolder.getId(),
      folderUrl: sessionFolder.getUrl(),
      jpgFileId: jpgFile.getId(),
      gifFileId: gifFile.getId()
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  try {
    const sessionId = String((e.parameter && e.parameter.sessionId) || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sessionId) return jsonOut({ status: 'not_found' });

    const root = getOrCreateRootFolder();
    const subIter = root.getFoldersByName(sessionId);
    if (!subIter.hasNext()) {
      return jsonOut({ status: 'uploading', sessionId: sessionId });
    }

    const folder = subIter.next();
    let jpgFileId = null;
    let gifFileId = null;
    const files = folder.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      if (f.getName().endsWith('.jpg')) jpgFileId = f.getId();
      if (f.getName().endsWith('.gif')) gifFileId = f.getId();
    }

    if (!jpgFileId || !gifFileId) {
      return jsonOut({ status: 'uploading', sessionId: sessionId });
    }

    return jsonOut({
      ok: true,
      status: 'ready',
      sessionId: sessionId,
      folderId: folder.getId(),
      folderUrl: folder.getUrl(),
      jpgFileId: jpgFileId,
      gifFileId: gifFileId
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
