"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { MediaUpload } from "@/components/media-upload";
import { api } from "@/lib/api";
import {
  fromNepalInput,
  placementName,
  toNepalInput,
  type Ad,
} from "@/lib/ads";
import { toast } from "@/lib/toast";
import styles from "./ads.module.css";

type Form = {
  name: string;
  placement: string;
  imageUrl: string;
  targetUrl: string;
  startsAt: string;
  endsAt: string;
  status: Ad["status"];
};
const blank: Form = {
  name: "",
  placement: "ENTRY_POPUP",
  imageUrl: "",
  targetUrl: "",
  startsAt: "",
  endsAt: "",
  status: "DRAFT",
};

export function AdEditor({ id }: { id?: string }) {
  const [form, setForm] = useState<Form>(blank);
  const [state, setState] = useState<"loading" | "failed" | "ready">(
    id ? "loading" : "ready",
  );
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [broken, setBroken] = useState("");
  const busy = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void api<Ad>("/ads/" + id, { signal: controller.signal, silent: true })
      .then((ad) => {
        if (controller.signal.aborted) return;
        setForm({
          name: ad.name,
          placement: ad.placement,
          status: ad.status,
          imageUrl: ad.imageUrl || "",
          targetUrl: ad.targetUrl || "",
          startsAt: toNepalInput(ad.startsAt),
          endsAt: toNepalInput(ad.endsAt),
        });
        setState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("failed");
      });
    return () => controller.abort();
  }, [id, attempt]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || uploading) return;
    if (!form.name.trim()) return toast.error("अभियानको नाम राख्नुहोस्।");
    if (form.status === "ACTIVE" && !form.imageUrl)
      return toast.error("सक्रिय गर्नुअघि ब्यानर अपलोड गर्नुहोस्।");
    if (form.startsAt && form.endsAt && form.startsAt >= form.endsAt)
      return toast.error("समाप्ति सुरु हुने समयभन्दा पछि राख्नुहोस्।");
    if (form.targetUrl.trim() && !/^https?:\/\//i.test(form.targetUrl.trim()))
      return toast.error("लिङ्क https:// वा http:// बाट सुरु हुनुपर्छ।");
    busy.current = true;
    setSaving(true);
    try {
      await api(id ? "/ads/" + id : "/ads", {
        method: id ? "PATCH" : "POST",
        silent: true,
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          imageUrl: form.imageUrl || null,
          targetUrl: form.targetUrl.trim() || null,
          startsAt: fromNepalInput(form.startsAt),
          endsAt: fromNepalInput(form.endsAt),
        }),
      });
      toast.success("विज्ञापन सुरक्षित भयो।");
      router.push("/ads");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "विज्ञापन सुरक्षित भएन।",
      );
      busy.current = false;
      setSaving(false);
    }
  }

  if (state === "loading") return <p role="status">विज्ञापन लोड हुँदैछ…</p>;
  if (state === "failed")
    return (
      <section className={"panel " + styles.notice} role="alert">
        <p>विज्ञापन लोड हुन सकेन।</p>
        <button
          className="secondary-btn"
          onClick={() => {
            setState("loading");
            setAttempt((i) => i + 1);
          }}
        >
          पुनः प्रयास गर्नुहोस्
        </button>
      </section>
    );

  return (
    <form onSubmit={submit} className={styles.editor}>
      <div className={styles.fields}>
        <section className="panel" aria-labelledby="ad-details">
          <div className="panel-head">
            <div>
              <h2 id="ad-details">अभियान विवरण</h2>
              <p>विज्ञापन कहाँ देखिने र क्लिक गर्दा कहाँ जाने तय गर्नुहोस्।</p>
            </div>
          </div>
          <fieldset disabled={saving} className={styles.formBody}>
            <label>
              अभियानको नाम
              <input
                required
                maxLength={150}
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                placeholder="जस्तै: दशैं विशेष अफर"
              />
            </label>
            <label>
              प्रदर्शन स्थान
              <select
                value={form.placement}
                onChange={(event) => set("placement", event.target.value)}
              >
                <option value="ENTRY_POPUP">
                  वेबसाइट खोल्दा — प्रवेश पपअप
                </option>
                <option value="HEADER">गृहपृष्ठ ब्यानर</option>
                {form.placement !== "ENTRY_POPUP" &&
                  form.placement !== "HEADER" && (
                    <option value={form.placement}>
                      {placementName(form.placement)}
                    </option>
                  )}
              </select>
            </label>
            {form.placement !== "ENTRY_POPUP" &&
              form.placement !== "HEADER" && (
                <p>यो पुरानो स्थान अहिले वेबसाइटमा जोडिएको छैन।</p>
              )}
            <label>
              क्लिक गर्ने लिङ्क (वैकल्पिक)
              <input
                type="url"
                value={form.targetUrl}
                onChange={(event) => set("targetUrl", event.target.value)}
                placeholder="https://…"
              />
            </label>
          </fieldset>
        </section>
        <section className="panel" aria-labelledby="ad-schedule">
          <div className="panel-head">
            <div>
              <h2 id="ad-schedule">प्रकाशन र तालिका</h2>
              <p>समय नेपाल समय (NPT) अनुसार हो। खाली राखे समय सीमा लाग्दैन।</p>
            </div>
          </div>
          <fieldset disabled={saving} className={styles.formBody}>
            <div className={styles.dateGrid}>
              <label>
                सुरु हुने समय
                <input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => set("startsAt", event.target.value)}
                />
              </label>
              <label>
                समाप्त हुने समय
                <input
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(event) => set("endsAt", event.target.value)}
                />
              </label>
            </div>
            <label>
              प्रकाशन अवस्था
              <select
                value={form.status}
                onChange={(event) =>
                  set("status", event.target.value as Ad["status"])
                }
              >
                <option value="DRAFT">मस्यौदा — वेबसाइटमा नदेखाउने</option>
                <option value="ACTIVE">सक्रिय — तोकिएको समयमा देखाउने</option>
                {id && <option value="PAUSED">रोकिएको</option>}
                {form.status === "EXPIRED" && (
                  <option value="EXPIRED">समाप्त</option>
                )}
              </select>
            </label>
          </fieldset>
        </section>
      </div>
      <section
        className={"panel " + styles.previewPanel}
        aria-labelledby="ad-creative"
      >
        <div className="panel-head">
          <div>
            <h2 id="ad-creative">ब्यानर र पूर्वावलोकन</h2>
            <p>आफ्नो कम्प्युटरबाट तस्बिर छान्नुहोस्।</p>
          </div>
        </div>
        <fieldset disabled={saving} className={styles.formBody}>
          <div className={styles.preview}>
            <div>
              {placementName(form.placement)} <span>पूर्वावलोकन</span>
            </div>
            {form.imageUrl && broken !== form.imageUrl ? (
              <img
                src={form.imageUrl}
                alt={form.name || "विज्ञापन ब्यानर"}
                onError={() => setBroken(form.imageUrl)}
              />
            ) : (
              <p>
                {form.imageUrl
                  ? "यो तस्बिर लोड हुन सकेन।"
                  : "अपलोडपछि यहाँ ब्यानर देखिन्छ।"}
              </p>
            )}
          </div>
          <MediaUpload
            accept="image/jpeg,image/png,image/webp,image/gif"
            compact
            onBusyChange={setUploading}
            onUploaded={(image) => {
              setBroken("");
              set("imageUrl", image.deliveryUrl || image.url);
            }}
          />
          {form.imageUrl && (
            <button
              className="secondary-btn"
              type="button"
              disabled={uploading}
              onClick={() => set("imageUrl", "")}
            >
              ब्यानर हटाउनुहोस्
            </button>
          )}
          {form.placement === "ENTRY_POPUP" && (
            <p>
              एक ट्याब सत्रमा एकपटक मात्र देखिन्छ। धेरै पपअप सक्रिय भए पछिल्लो
              अपडेट भएको अभियान देखिन्छ।
            </p>
          )}
        </fieldset>
      </section>
      <div className={styles.saveBar}>
        <Link className="secondary-btn" href="/ads">
          विज्ञापन सूची
        </Link>
        <button
          className="primary-btn"
          disabled={uploading || saving}
          type="submit"
        >
          {saving
            ? "सुरक्षित हुँदैछ…"
            : form.status === "DRAFT"
              ? "मस्यौदा सुरक्षित गर्नुहोस्"
              : "अभियान सुरक्षित गर्नुहोस्"}
        </button>
      </div>
    </form>
  );
}
