import { Capacitor, registerPlugin } from '@capacitor/core'

const reminders = registerPlugin('CaseReminders')

export async function syncCaseReminders(entries, clock) {
  if (Capacitor.getPlatform() !== 'android') return
  const dates = [...new Set(entries
    .filter(({ status, due }) => status !== 'Delivered' && status !== 'Cancelled' && due >= clock.today)
    .map(({ due }) => due))]
  try {
    await reminders.sync({ dates, timezone: clock.timezone })
  } catch (error) {
    console.warn('Could not schedule Android case reminders.', error)
  }
}

export async function clearCaseReminders() {
  if (Capacitor.getPlatform() !== 'android') return
  try {
    await reminders.clear()
  } catch (error) {
    console.warn('Could not clear Android case reminders.', error)
  }
}
