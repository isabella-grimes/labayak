/** JSON for a <script type="application/ld+json">: "<" is escaped so data can never close the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c")
