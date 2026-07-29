// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AuthShell } from "./AuthShell"
import {
  callbackPath,
  ForgotPasswordForm,
  ResetPasswordForm,
  SignInForm,
} from "./AuthForms"

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  signUpEmail: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mocks.push,
    refresh: mocks.refresh,
  }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    requestPasswordReset: mocks.requestPasswordReset,
    resetPassword: mocks.resetPassword,
    signIn: {
      email: mocks.signInEmail,
      social: mocks.signInSocial,
    },
    signUp: {
      email: mocks.signUpEmail,
    },
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(window, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  })
})

afterEach(cleanup)

describe("auth form presentation", () => {
  it("keeps callback redirects on safe local paths", () => {
    expect(callbackPath("/design?from=auth")).toBe("/design?from=auth")
    expect(callbackPath("https://example.com")).toBe("/design")
    expect(callbackPath("//example.com")).toBe("/design")
    expect(callbackPath(null)).toBe("/design")
  })

  it("renders a token-based shared auth card", () => {
    render(
      <AuthShell subtitle="Continue to your canvas." title="Welcome back">
        <p>Form content</p>
      </AuthShell>
    )

    const card = screen.getByTestId("auth-card")
    expect(card.getAttribute("data-motion-panel")).toBe("true")
    expect(card.className).toContain("border-editor-border")
    expect(card.className).toContain("bg-editor-panel")
    expect(card.className).toContain("shadow-editor-panel")
    expect(
      screen
        .getByRole("link", { name: "Sarvakrit Designer home" })
        .getAttribute("href")
    ).toBe("/")
  })

  it("provides labeled sign-in fields and a password visibility control", () => {
    render(<SignInForm googleEnabled={false} />)

    const password = screen.getByLabelText("Password")
    expect(password.getAttribute("type")).toBe("password")

    const revealButton = screen.getByRole("button", { name: "Show password" })
    expect(revealButton.className).toContain("inset-y-px")
    expect(revealButton.className).not.toContain("translate-y")

    fireEvent.click(revealButton)
    expect(password.getAttribute("type")).toBe("text")

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }))
    expect(password.getAttribute("type")).toBe("password")
    expect(screen.getByLabelText("Email")).toBeTruthy()
    expect(
      (
        screen.getByRole("button", {
          name: "Continue with Google",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)
    expect(
      screen
        .getByRole("link", { name: "Forgot password?" })
        .getAttribute("href")
    ).toBe("/forgot-password")
  })

  it("keeps an invalid reset link disabled and explains the problem", () => {
    render(<ResetPasswordForm token={null} />)

    expect(
      (screen.getByLabelText("New password") as HTMLInputElement).disabled
    ).toBe(true)
    expect(
      (screen.getByLabelText("Confirm new password") as HTMLInputElement)
        .disabled
    ).toBe(true)
    expect(
      (
        screen.getByRole("button", {
          name: "Reset password",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true)
    expect(screen.getByRole("alert").textContent).toContain("missing a token")
  })

  it("rejects mismatched reset passwords before calling Better Auth", async () => {
    render(<ResetPasswordForm token="valid-token" />)

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "password-one" },
    })
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "password-two" },
    })
    fireEvent.submit(
      screen.getByRole("button", { name: "Reset password" }).closest("form")!
    )

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Passwords do not match"
      )
    })
    expect(mocks.resetPassword).not.toHaveBeenCalled()
  })

  it("shows the non-enumerating completion state after a reset request", async () => {
    mocks.requestPasswordReset.mockResolvedValue({ error: null })
    render(<ForgotPasswordForm />)

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "designer@example.com" },
    })
    fireEvent.submit(
      screen.getByRole("button", { name: "Send reset link" }).closest("form")!
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Check your inbox" })
      ).toBeTruthy()
    })
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      email: "designer@example.com",
      redirectTo: "http://localhost:3000/reset-password",
    })
    expect(screen.getByText(/If an account exists/)).toBeTruthy()
  })
})
