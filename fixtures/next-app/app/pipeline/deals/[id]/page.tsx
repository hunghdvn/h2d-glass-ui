// The page a card of the pipeline links to.
export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main style={{ padding: '32px 24px' }}>
      <h1>{`Deal ${id}`}</h1>
    </main>
  );
}
