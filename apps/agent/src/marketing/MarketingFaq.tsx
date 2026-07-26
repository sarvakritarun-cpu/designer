"use client"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"

const FAQ_ITEMS = [
  {
    answer:
      "Sarvakrit creates editable YouTube thumbnails, square social posts, story and reel graphics, and landscape digital ads.",
    question: "What can Sarvakrit create?",
  },
  {
    answer:
      "Yes. Text, shapes, imagery, colors, effects, and layout remain available on the canvas after AI creates the first version.",
    question: "Are the designs editable?",
  },
  {
    answer:
      "The launch formats are 1280 × 720 YouTube thumbnails, 1080 × 1080 square posts, 1080 × 1920 story graphics, and 1200 × 628 landscape ads.",
    question: "Which sizes are supported?",
  },
  {
    answer:
      "Yes. Attach JPEG, PNG, or WebP images to your prompt and tell Designer AI how you want them used.",
    question: "Can I upload my own images?",
  },
  {
    answer:
      "Yes. Ask for a focused change—such as a stronger headline, higher contrast, a different image, or a clearer call to action—and Designer AI works with the existing graphic.",
    question: "Can I revise an existing graphic?",
  },
  {
    answer:
      "No. Describe the outcome you want and Designer AI creates the initial composition. The canvas remains available when you want precise control.",
    question: "Do I need graphic-design experience?",
  },
  {
    answer:
      "Your current document is saved in your browser as you work, with a previous recovery copy available when needed.",
    question: "How is my work saved?",
  },
  {
    answer:
      "Select the finished frame and use the editor’s export controls to download the graphic at its native dimensions.",
    question: "How do I export?",
  },
] as const

export function MarketingFaq() {
  return (
    <Accordion className="border-marketing-hairline bg-card" multiple>
      {FAQ_ITEMS.map((item) => (
        <AccordionItem key={item.question} value={item.question}>
          <AccordionTrigger className="px-5 py-5 font-marketing text-base sm:px-6">
            {item.question}
          </AccordionTrigger>
          <AccordionContent className="px-1 pb-5 font-marketing text-base leading-7 text-muted-foreground sm:px-2">
            {item.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
