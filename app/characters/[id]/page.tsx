import { CharacterDetail } from "@/app/components/CharacterDetail";

export default async function CharacterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CharacterDetail characterId={id} />;
}
