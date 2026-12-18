import { TournamentBracket } from "@/components/tournament/TournamentBracket";

export default async function TournamentPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <TournamentBracket code={code} />;
}
