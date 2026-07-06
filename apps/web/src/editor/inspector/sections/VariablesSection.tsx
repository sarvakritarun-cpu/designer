import { X } from "lucide-react"

import {
  ColorVariableBindingRoot,
  NumberVariableBindingRoot,
  VariableValueCell,
  VariablesRoot,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"

import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"

export function VariablesSection() {
  return (
    <InspectorDisclosure testId="inspector-variables" title="Variables">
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
              <select
                className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
                onChange={(event) =>
                  actions.setActiveCollection(event.target.value)
                }
                value={activeCollection?.id ?? ""}
              >
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            )}

            {activeCollection && (
              <input
                className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
                <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase">
                  <span>Modes</span>
                  <button onClick={actions.addMode} type="button">
                    Add
                  </button>
                </div>
                {activeModes.map((mode) => (
                  <input
                    className="h-7 w-full rounded-lg border border-border bg-background px-2 text-xs"
                    defaultValue={mode.name}
                    key={mode.modeId}
                    onBlur={(event) =>
                      actions.renameMode(mode.modeId, event.target.value)
                    }
                  />
                ))}
              </div>
            )}

            <input
              className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search variables"
              value={searchTerm}
            />

            <div className="space-y-2">
              {rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  {collections.length === 0
                    ? "Add a collection to start."
                    : "No variables."}
                </div>
              ) : (
                rows.map((row) => (
                  <div
                    className="rounded-xl border border-border p-2"
                    key={row.id}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        className="h-7 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
                        defaultValue={row.variable.name}
                        onBlur={(event) =>
                          actions.renameVariable(
                            row.variable.id,
                            event.target.value
                          )
                        }
                      />
                      <span className="text-[10px] text-muted-foreground">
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
                            <label className="grid grid-cols-[4rem_1fr] items-center gap-2 text-xs">
                              <span className="truncate text-muted-foreground">
                                {mode.name}
                              </span>
                              <input
                                className="h-7 rounded-lg border border-border bg-background px-2 font-mono"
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

            <div className="space-y-2 border-t border-border pt-2">
              <ColorVariableBindingRoot path="fills/0/color">
                {({
                  actions: bindingActions,
                  bindingState,
                  createAndBindColor,
                  variables: colorVariables,
                  boundVariable,
                }) => (
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">
                      Fill color: {bindingState}
                    </div>
                    <select
                      className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
                      onChange={(event) => {
                        if (event.target.value) {
                          bindingActions.bind(event.target.value)
                        }
                      }}
                      value={boundVariable?.id ?? ""}
                    >
                      <option value="">Unbound</option>
                      {colorVariables.map((variable) => (
                        <option key={variable.id} value={variable.id}>
                          {variable.name}
                        </option>
                      ))}
                    </select>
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
                    <div className="text-xs text-muted-foreground">
                      Width: {bindingState}
                    </div>
                    <select
                      className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
                      onChange={(event) => {
                        if (event.target.value) {
                          bindingActions.bind(event.target.value)
                        }
                      }}
                      value={boundVariable?.id ?? ""}
                    >
                      <option value="">Unbound</option>
                      {numberVariables.map((variable) => (
                        <option key={variable.id} value={variable.id}>
                          {variable.name}
                        </option>
                      ))}
                    </select>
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
    </InspectorDisclosure>
  )
}
