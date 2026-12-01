import { Shell } from "@/components/shell";
import { ArticleEditor } from "@/components/article-editor";
export default async function EditArticle({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Shell title="समाचार सम्पादन">
      <ArticleEditor articleId={id} />
    </Shell>
  );
}
