import { Plus } from "lucide-react"

import { FAQ_ITEMS } from "./content"

/** Native disclosures, so the page ships no script for them. */
export function MarketingFaq() {
  return (
    <div className="mk-faq mk-line border-t">
      {FAQ_ITEMS.map(({ answer, question }) => (
        <details className="mk-line border-b" key={question}>
          <summary className="mk-label">
            {question}
            <Plus aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </summary>
          <p className="mk-body max-w-[60ch] pb-6">{answer}</p>
        </details>
      ))}
    </div>
  )
}
