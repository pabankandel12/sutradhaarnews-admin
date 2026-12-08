import { api } from "./api";

export type UploadedMedia = {
  id: string;
  key: string;
  url: string;
  deliveryUrl?: string;
  type: "IMAGE" | "VIDEO";
};

export async function uploadMedia(
  file: File,
  onProgress?: (percent: number) => void,
) {
  const signed = await api<{
    key: string;
    ticket: string;
    uploadUrl: string;
    type: "IMAGE" | "VIDEO";
    uploadParams: Record<string, string | number>;
  }>("/media/upload-url", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      size: file.size,
    }),
  });

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", signed.uploadUrl);
    request.timeout = 180_000;
    request.ontimeout = () =>
      reject(new Error("अपलोड समय सकियो। पुनः प्रयास गर्नुहोस्।"));
    request.upload.onprogress = (event) =>
      event.lengthComputable &&
      onProgress?.(Math.round((event.loaded / event.total) * 100));
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error(
            request.status === 401 || request.status === 403
              ? "Cloudinary ले अपलोड अस्वीकार गर्‍यो। API को Cloudinary सेटिङ जाँच्नुहोस्।"
              : `Cloudinary मा अपलोड भएन (${request.status})।`,
          ));
    request.onerror = () =>
      reject(new Error("Cloudinary सँग जडान हुन सकेन। इन्टरनेट जाँचेर पुनः प्रयास गर्नुहोस्।"));
    const form = new FormData();
    Object.entries(signed.uploadParams).forEach(([key, value]) =>
      form.append(key, String(value)),
    );
    form.append("file", file);
    request.send(form);
  });

  return api<UploadedMedia>("/media/complete", {
    method: "POST",
    body: JSON.stringify({
      key: signed.key,
      ticket: signed.ticket,
      mimeType: file.type,
      size: file.size,
      type: signed.type,
      title: file.name,
    }),
  });
}
