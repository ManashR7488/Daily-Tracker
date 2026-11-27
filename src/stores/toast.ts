import { create } from 'zustand'
import { newId } from '../lib/id'

export interface Toast {
  id: string
  message: string
  action?: { label: string; run: () => void }
}

interface ToastStore {
  toast: Toast | null
  show: (message: string, action?: Toast['action']) => void
  dismiss: () => void
}

let timer: ReturnType<typeof setTimeout> | undefined

export const useToast = create<ToastStore>((set) => ({
  toast: null,
  show: (message, action) => {
    clearTimeout(timer)
    set({ toast: { id: newId(), message, action } })
    timer = setTimeout(() => set({ toast: null }), action ? 5000 : 2500)
  },
  dismiss: () => {
    clearTimeout(timer)
    set({ toast: null })
  },
}))

export const showToast = (message: string, action?: Toast['action']) =>
  useToast.getState().show(message, action)
