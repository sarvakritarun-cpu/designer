"use client"

import { createContext, useContext } from "react"

import type { DesignerDocumentLeaseCredential } from "@workspace/agent-contracts"
import type { CloudPersistenceController } from "@/editor/cloud/use-cloud-document-persistence"

export type DocumentPersistenceContextValue = CloudPersistenceController & {
  credential: DesignerDocumentLeaseCredential | null
  documentId: string
}

const DocumentPersistenceContext =
  createContext<DocumentPersistenceContextValue | null>(null)

export function DocumentPersistenceProvider({
  children,
  value,
}: {
  children: React.ReactNode
  value: DocumentPersistenceContextValue
}) {
  return (
    <DocumentPersistenceContext.Provider value={value}>
      {children}
    </DocumentPersistenceContext.Provider>
  )
}

export function useOptionalDocumentPersistence() {
  return useContext(DocumentPersistenceContext)
}
