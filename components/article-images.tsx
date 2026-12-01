"use client";
import { MediaPicker } from "./media-picker";
import { MediaUpload } from "./media-upload";
import { editArticleImage, readArticleImages } from "@/lib/article-images";
import type { UploadedMedia } from "@/lib/upload";
import styles from "./article-images.module.css";

export function ArticleImages({
  html,
  onChange,
  onAdd,
  onBusyChange,
}: {
  html: string;
  onChange: (html: string) => void;
  onAdd: (images: UploadedMedia[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const images = readArticleImages(html);
  return (
    <section
      className={`editor-card ${styles.panel}`}
      aria-label="समाचारका तस्बिरहरू"
    >
      <div className={styles.heading}>
        <div>
          <h3>समाचारका तस्बिरहरू</h3>
          <p>
            धेरै तस्बिर थप्नुहोस्, क्रम मिलाउनुहोस् र क्याप्सन लेख्नुहोस्। मुख्य तस्बिर छुट्टै चयन
            हुन्छ।
          </p>
        </div>
        <span>{images.length} तस्बिर</span>
      </div>
      <div className={styles.sources}>
        <MediaPicker
          onSelectMany={(items) =>
            onAdd(items.map((item) => ({ ...item, url: item.deliveryUrl })))
          }
        />
        <MediaUpload
          compact
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          onBusyChange={onBusyChange}
          onUploaded={(image) => onAdd([image])}
        />
      </div>
      {images.length ? (
        <ol className={styles.list}>
          {images.map((image, index) => (
            <li key={`${index}:${image.src}`}>
              <img src={image.src} alt={image.alt} />
              <div className={styles.fields}>
                <label>
                  वैकल्पिक पाठ (Alt text)
                  <input
                    value={image.alt}
                    onChange={(event) =>
                      onChange(
                        editArticleImage(html, index, {
                          alt: event.target.value,
                        }),
                      )
                    }
                    placeholder="तस्बिरमा के देखिन्छ?"
                  />
                </label>
                <label>
                  क्याप्सन / तस्बिर श्रेय
                  <input
                    value={image.caption}
                    onChange={(event) =>
                      onChange(
                        editArticleImage(html, index, {
                          caption: event.target.value,
                        }),
                      )
                    }
                    placeholder="विवरण र फोटोग्राफरको नाम"
                  />
                </label>
                <div className={styles.actions}>
                  <button
                    type="button"
                    disabled={!index}
                    aria-label={`तस्बिर ${index + 1} माथि सार्नुहोस्`}
                    onClick={() => onChange(editArticleImage(html, index, -1))}
                  >
                    माथि
                  </button>
                  <button
                    type="button"
                    disabled={index === images.length - 1}
                    aria-label={`तस्बिर ${index + 1} तल सार्नुहोस्`}
                    onClick={() => onChange(editArticleImage(html, index, 1))}
                  >
                    तल
                  </button>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`तस्बिर ${index + 1} लेखबाट हटाउनुहोस्`}
                    onClick={() =>
                      onChange(editArticleImage(html, index, "remove"))
                    }
                  >
                    लेखबाट हटाउनुहोस्
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>
          थपिएका तस्बिरहरू लेखको अन्त्यमा देखिन्छन्। सम्पादकमा पाठबीच पनि राख्न सकिन्छ।
        </p>
      )}
      <small>
        लेखबाट हटाउँदा Cloudinary वा मिडिया पुस्तकालयको मूल फाइल मेटिँदैन। परिवर्तन लागू
        गर्न समाचार सुरक्षित गर्नुहोस्।
      </small>
    </section>
  );
}
