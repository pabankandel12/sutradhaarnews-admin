"use client";
import { toast } from "@/lib/toast";
import { useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCloudArrowUp,
  faImage,
  faVideo,
} from "@fortawesome/free-solid-svg-icons";
import { uploadMedia, UploadedMedia } from "@/lib/upload";

export function MediaUpload({
  accept = "image/*,video/*",
  compact = false,
  multiple = false,
  onBusyChange,
  onUploaded,
}: {
  accept?: string;
  compact?: boolean;
  multiple?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onUploaded?: (media: UploadedMedia) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploaded, setUploaded] = useState<UploadedMedia | null>(null);
  const [batch, setBatch] = useState({ current: 0, total: 0 });
  const imageOnly = accept.startsWith("image/") && !accept.includes("video");
  const videoOnly = accept.startsWith("video/") && !accept.includes("image");
  const uploading = useRef(false);
  const choose = async (files: File[]) => {
    if (!files.length || uploading.current) return;
    uploading.current = true;
    onBusyChange?.(true);
    setProgress(0);
    try {
      for (const [index, file] of files.entries()) {
        setBatch({ current: index + 1, total: files.length });
        setProgress(0);
        try {
          const image = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
          ].includes(file.type);
          const video = ["video/mp4", "video/webm", "video/quicktime"].includes(
            file.type,
          );
          if (
            (!image && !video) ||
            (imageOnly && !image) || (videoOnly && !video)
          )
            throw new Error("समर्थित तस्बिर वा भिडियो छान्नुहोस्।");
          if (file.size > (image ? 15 : 100) * 1024 * 1024)
            throw new Error(
              image
                ? "तस्बिर अधिकतम १५ MB हुनुपर्छ।"
                : "भिडियो अधिकतम १०० MB हुनुपर्छ।",
            );
          const media = await uploadMedia(file, setProgress);
          setUploaded(media);
          onUploaded?.(media);
        } catch (reason) {
          toast.error(
            `${file.name}: ${reason instanceof Error ? reason.message : "अपलोड हुन सकेन"}`,
          );
        }
      }
    } finally {
      setProgress(null);
      uploading.current = false;
      onBusyChange?.(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className={compact ? "media-upload compact" : "media-upload"}>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        aria-label={videoOnly ? "भिडियो अपलोड गर्नुहोस्" : multiple ? "धेरै तस्बिर अपलोड गर्नुहोस्" : "मिडिया अपलोड गर्नुहोस्"}
        hidden
        onChange={(event) => void choose(Array.from(event.target.files || []))}
      />
      <button
        type="button"
        className="upload-box"
        onClick={() => input.current?.click()}
        disabled={progress !== null}
      >
        <FontAwesomeIcon
          icon={
            uploaded?.type === "VIDEO"
              ? faVideo
              : uploaded
                ? faImage
                : faCloudArrowUp
          }
        />
        <b>
          {progress !== null
            ? `अपलोड ${batch.current}/${batch.total} · ${progress}%`
            : uploaded
              ? "अपलोड सफल"
              : multiple
                ? "धेरै तस्बिर छान्नुहोस्"
                : videoOnly ? "कम्प्युटरबाट भिडियो छान्नुहोस्" : imageOnly ? "कम्प्युटरबाट तस्बिर छान्नुहोस्" : "तस्बिर वा भिडियो छान्नुहोस्"}
        </b>
        <span>
          {uploaded?.key ||
            (videoOnly ? "MP4, WebM वा MOV · अधिकतम १०० MB" : multiple || imageOnly
              ? "JPG, PNG, WebP वा GIF · प्रति तस्बिर अधिकतम १५ MB"
              : "JPG, PNG, WebP, GIF, MP4, WebM वा MOV")}
        </span>
        {progress !== null && <i style={{ width: `${progress}%` }} />}
      </button>
    </div>
  );
}
