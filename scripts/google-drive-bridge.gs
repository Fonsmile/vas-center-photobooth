/**
 * VAS CENTER™ PHOTO BOOTH — Google Drive Storage Bridge (Google Apps Script)
 * -------------------------------------------------------------------------
 * ล็อกโฟลเดอร์ปลายทางเรียบร้อยแล้ว:
 *   ชื่อโฟลเดอร์: VAS_PhotoBooth
 *   Folder ID:   10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC
 *   ลิงก์:        https://drive.google.com/drive/folders/10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC
 *
 * วิธีเปิดใช้งาน (1 นาที ฟรี 100% โทเคนไม่หมดอายุระหว่างงาน):
 * 1. เปิด https://script.google.com ด้วยบัญชี tansita.koki@gmail.com
 * 2. กด "New project" ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดนี้ลงไป กดบันทึก
 * 3. กด "Deploy" (มุมขวาบน) -> "New deployment" -> เลือกชนิด "Web app"
 *    - Execute as: "Me (tansita.koki@gmail.com)"
 *    - Who has access: "Anyone"
 * 4. กด Deploy แล้วคัดลอก Web App URL (https://script.google.com/macros/s/.../exec) ส่งกลับมาให้ผมได้เลยครับ
 */

const ROOT_FOLDER_ID = '10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC';
const ROOT_FOLDER_NAME = 'VAS_PhotoBooth';

function getTargetRootFolder() {
  try {
    return DriveApp.getFolderById(ROOT_FOLDER_ID);
  } catch (err) {
    const iter = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
    if (iter.hasNext()) return iter.next();
    return DriveApp.createFolder(ROOT_FOLDER_NAME);
  }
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

    const root = getTargetRootFolder();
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
    if (!sessionId) return jsonOut({ ok: true, status: 'alive', rootFolderId: ROOT_FOLDER_ID });

    const root = getTargetRootFolder();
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
