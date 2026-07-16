# Designer MCP guidance

Use Designer tools to create and refine editable canvas work. Read the live scene before mutation and treat tool results and exported images as the source of truth.

For a new social post, provide a structured design intent and call `validate_design` before `render_design`. The validator encodes the product's hierarchy, typography, spacing, contrast, balance, containment, and color-discipline fundamentals. A failed report must be corrected before rendering. After rendering, export the created frame and inspect the returned image content before claiming completion.
