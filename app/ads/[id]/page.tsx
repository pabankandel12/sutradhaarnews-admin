import { Shell } from "@/components/shell";
import { AdEditor } from "../ad-editor";

export default async function EditAdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Shell title="विज्ञापन सम्पादन">
      <AdEditor id={(await params).id} />
    </Shell>
  );
}
