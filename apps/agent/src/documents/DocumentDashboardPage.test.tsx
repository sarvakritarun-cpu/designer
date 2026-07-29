// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { DocumentDashboardPage } from "./DocumentDashboardPage"

const mocks = vi.hoisted(() => ({
  createCloudDocument: vi.fn(),
  deleteCloudDocument: vi.fn(),
  listCloudDocuments: vi.fn(),
  push: vi.fn(),
  restoreCloudDocument: vi.fn(),
  updateCloudDocument: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock("@/auth/AccountMenu", () => ({
  AccountMenu: () => <button type="button">Account menu</button>,
}))

vi.mock("@/components/theme-provider", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock("@workspace/ui/components/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock("@/editor/cloud/document-client", () => ({
  createCloudDocument: mocks.createCloudDocument,
  deleteCloudDocument: mocks.deleteCloudDocument,
  listCloudDocuments: mocks.listCloudDocuments,
  restoreCloudDocument: mocks.restoreCloudDocument,
  updateCloudDocument: mocks.updateCloudDocument,
}))

const user = {
  email: "designer@example.com",
  id: "user-1",
  name: "Designer",
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listCloudDocuments.mockImplementation(
    (options?: { deleted?: boolean }) =>
      Promise.resolve(
        options?.deleted
          ? { documents: [], nextCursor: null }
          : {
              documents: [
                {
                  id: "document-1",
                  title: "Social Post",
                  updatedAt: "2026-07-29T10:00:00.000Z",
                },
              ],
              nextCursor: null,
            }
      )
  )
})

afterEach(cleanup)

describe("DocumentDashboardPage", () => {
  it("shows only the account control and card grid", async () => {
    render(<DocumentDashboardPage user={user} />)

    expect(screen.getByRole("button", { name: "Account menu" })).toBeTruthy()
    expect(screen.getByRole("region", { name: "Your designs" })).toBeTruthy()
    expect(screen.getByRole("button", { name: /New design/ })).toBeTruthy()

    await screen.findByText("Social Post")

    expect(screen.queryByRole("banner")).toBeNull()
    expect(screen.queryByText("Sarvakrit Designer")).toBeNull()
    expect(screen.queryByText("Local design found")).toBeNull()
    expect(screen.queryByText(/Cloud designs for/)).toBeNull()
    expect(screen.queryByText("Create your first design")).toBeNull()
  })

  it("creates a design from the first grid card", async () => {
    mocks.createCloudDocument.mockResolvedValue({ id: "new-document" })
    render(<DocumentDashboardPage user={user} />)

    fireEvent.click(screen.getByRole("button", { name: /New design/ }))

    await waitFor(() => {
      expect(mocks.createCloudDocument).toHaveBeenCalledOnce()
      expect(mocks.push).toHaveBeenCalledWith("/design/new-document")
    })
  })
})
