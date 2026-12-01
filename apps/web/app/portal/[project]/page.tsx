// Client portal (published versions only) — build step 6. Design: design/Client Portal.dc.html
export default async function Portal({ params }: { params: Promise<{ project: string }> }) {
  const { project } = await params;
  return <main className="p-12 font-display-72 text-4xl">Portal · {project}</main>;
}
