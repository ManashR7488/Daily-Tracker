import { AnimatePresence } from 'motion/react'
import { useNav, type OpenOverlay } from '../stores/nav'
import { AddExpenseSheet } from './AddExpenseSheet'
import { ExpenseSheet, SettlementSheet } from './DetailSheets'
import { LockAfterSheet, LockOffSheet, LockSetupSheet } from './lock/LockSheets'
import { SettleSheet } from './SettleSheet'
import { ConfirmSheet, GroupNameSheet, MemberSheet } from './SmallSheets'

function OverlayContent({ overlay, depth }: { overlay: OpenOverlay; depth: number }) {
  switch (overlay.type) {
    case 'addExpense':
      return <AddExpenseSheet expenseId={overlay.expenseId} depth={depth} />
    case 'expense':
      return <ExpenseSheet expenseId={overlay.expenseId} depth={depth} />
    case 'settle':
      return <SettleSheet memberId={overlay.memberId} depth={depth} />
    case 'settlement':
      return <SettlementSheet settlementId={overlay.settlementId} depth={depth} />
    case 'member':
      return <MemberSheet memberId={overlay.memberId} depth={depth} />
    case 'groupName':
      return <GroupNameSheet depth={depth} />
    case 'confirm':
      return <ConfirmSheet overlay={overlay} depth={depth} />
    case 'lockSetup':
      return <LockSetupSheet mode={overlay.mode} depth={depth} />
    case 'lockOff':
      return <LockOffSheet depth={depth} />
    case 'lockAfter':
      return <LockAfterSheet depth={depth} />
  }
}

export function OverlayHost() {
  const overlays = useNav((s) => s.overlays)
  return (
    <AnimatePresence>
      {overlays.map((overlay, i) => (
        <OverlayContent key={overlay.key} overlay={overlay} depth={i} />
      ))}
    </AnimatePresence>
  )
}
