/** A website shown without its `https://`, which opens in a new tab. */
export function WebsiteLink({ website }: { website: string }) {
  return (
    <a href={website} target="_blank" rel="noreferrer" className="text-info-text hover:underline">
      {website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
    </a>
  )
}
