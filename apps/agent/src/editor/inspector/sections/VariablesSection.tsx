import { X } from "lucide-react"

import {
  ColorVariableBindingRoot,
  NumberVariableBindingRoot,
  VariableValueCell,
  VariablesRoot,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"

export function VariablesPanelContent() {
  return (
    <div data-testid="inspector-variables">
      <VariablesRoot>
        {({
          actions,
          activeCollection,
          activeModes,
          collections,
          rows,
          searchTerm,
          setSearchTerm,
        }) => (
          <div className="space-y-3">
            <div className="flex gap-1">
              <Button
                className="flex-1"
                onClick={actions.addCollection}
                size="sm"
                type="button"
                variant="ghost"
              >
                Collection
              </Button>
              <Button
                className="flex-1"
                disabled={!activeCollection}
                onClick={() => actions.addVariable("COLOR")}
                size="sm"
                type="button"
                variant="ghost"
              >
                Color
              </Button>
              <Button
                className="flex-1"
                disabled={!activeCollection}
                onClick={() => actions.addVariable("FLOAT")}
                size="sm"
                type="button"
                variant="ghost"
              >
                Number
              </Button>
            </div>

            {collections.length > 0 && (
              <Select
                onValueChange={(value) => {
                  if (value) {
                    actions.setActiveCollection(value)
                  }
                }}
                value={activeCollection?.id ?? null}
              >
                <SelectTrigger
                  aria-label="Variable collection"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {collections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.id}>
                      {collection.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {activeCollection && (
              <Input
                aria-label="Collection name"
                className="w-full"
                defaultValue={activeCollection.name}
                onBlur={(event) =>
                  actions.renameCollection(
                    activeCollection.id,
                    event.target.value
                  )
                }
              />
            )}

            {activeCollection && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-ui-meta text-editor-text-muted uppercase">
                  <span>Modes</span>
                  <Button
                    onClick={actions.addMode}
                    size="xs"
                    type="button"
                    variant="ghost"
                  >
                    Add
                  </Button>
                </div>
                {activeModes.map((mode) => (
                  <Input
                    aria-label="Mode name"
                    className="h-7 w-full"
                    defaultValue={mode.name}
                    key={mode.modeId}
                    onBlur={(event) =>
                      actions.renameMode(mode.modeId, event.target.value)
                    }
                  />
                ))}
              </div>
            )}

            <Input
              className="w-full"
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search variables"
              value={searchTerm}
            />

            <div className="space-y-2">
              {rows.length === 0 ? (
                <div className="rounded-editor-section border border-dashed border-editor-border p-3 text-center text-ui-control text-editor-text-muted">
                  {collections.length === 0
                    ? "Add a collection to start."
                    : "No variables."}
                </div>
              ) : (
                rows.map((row) => (
                  <div
                    className="rounded-editor-section border border-editor-border bg-editor-surface p-2"
                    key={row.id}
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label="Variable name"
                        className="h-7 min-w-0 flex-1"
                        defaultValue={row.variable.name}
                        onBlur={(event) =>
                          actions.renameVariable(
                            row.variable.id,
                            event.target.value
                          )
                        }
                      />
                      <span className="text-ui-meta text-editor-text-muted">
                        {row.variable.type}
                      </span>
                      <InspectorIconButton
                        destructive
                        label="Remove variable"
                        onClick={() => actions.removeVariable(row.variable.id)}
                      >
                        <X />
                      </InspectorIconButton>
                    </div>
                    <div className="mt-2 space-y-1">
                      {activeModes.map((mode) => (
                        <VariableValueCell
                          key={`${row.variable.id}:${mode.modeId}`}
                          modeId={mode.modeId}
                          variableId={row.variable.id}
                        >
                          {({ actions: cellActions, formattedValue }) => (
                            <label className="grid grid-cols-[4rem_1fr] items-center gap-2 text-ui-control">
                              <span className="truncate text-editor-text-muted">
                                {mode.name}
                              </span>
                              <Input
                                aria-label={`${mode.name} value`}
                                className="h-7 font-mono"
                                defaultValue={formattedValue}
                                onBlur={(event) =>
                                  cellActions.updateFromRaw(event.target.value)
                                }
                              />
                            </label>
                          )}
                        </VariableValueCell>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 border-t border-editor-border pt-2">
              <ColorVariableBindingRoot path="fills/0/color">
                {({
                  actions: bindingActions,
                  bindingState,
                  createAndBindColor,
                  variables: colorVariables,
                  boundVariable,
                }) => (
                  <div className="space-y-1">
                    <div className="text-ui-control text-editor-text-muted">
                      Fill color: {bindingState}
                    </div>
                    <Select
                      onValueChange={(value) => {
                        if (value === "unbound") {
                          bindingActions.unbind()
                        } else if (value) {
                          bindingActions.bind(value)
                        }
                      }}
                      value={boundVariable?.id ?? "unbound"}
                    >
                      <SelectTrigger
                        aria-label="Fill color variable"
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unbound">Unbound</SelectItem>
                        {colorVariables.map((variable) => (
                          <SelectItem key={variable.id} value={variable.id}>
                            {variable.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-1">
                      <Button
                        className="flex-1"
                        onClick={() =>
                          createAndBindColor("New color", {
                            a: 1,
                            b: 0,
                            g: 0,
                            r: 0,
                          })
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Create
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={bindingActions.unbind}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Unbind
                      </Button>
                    </div>
                  </div>
                )}
              </ColorVariableBindingRoot>

              <NumberVariableBindingRoot path="width">
                {({
                  actions: bindingActions,
                  bindingState,
                  createAndBindNumber,
                  variables: numberVariables,
                  boundVariable,
                }) => (
                  <div className="space-y-1">
                    <div className="text-ui-control text-editor-text-muted">
                      Width: {bindingState}
                    </div>
                    <Select
                      onValueChange={(value) => {
                        if (value === "unbound") {
                          bindingActions.unbind()
                        } else if (value) {
                          bindingActions.bind(value)
                        }
                      }}
                      value={boundVariable?.id ?? "unbound"}
                    >
                      <SelectTrigger
                        aria-label="Width variable"
                        className="w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unbound">Unbound</SelectItem>
                        {numberVariables.map((variable) => (
                          <SelectItem key={variable.id} value={variable.id}>
                            {variable.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-1">
                      <Button
                        className="flex-1"
                        onClick={() => createAndBindNumber("New number", 100)}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Create
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={bindingActions.unbind}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Unbind
                      </Button>
                    </div>
                  </div>
                )}
              </NumberVariableBindingRoot>
            </div>
          </div>
        )}
      </VariablesRoot>
    </div>
  )
}

export function VariablesSection() {
  return (
    <InspectorDisclosure
      kind="variables"
      testId="inspector-variables-section"
      title="Variables"
    >
      <VariablesPanelContent />
    </InspectorDisclosure>
  )
}
