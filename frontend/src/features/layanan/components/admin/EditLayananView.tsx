"use client"

import LayananFormView from "./LayananFormView"

interface EditLayananViewProps {
  layananId: string
}

export default function EditLayananView({ layananId }: EditLayananViewProps) {
  return <LayananFormView layananId={layananId} />
}
