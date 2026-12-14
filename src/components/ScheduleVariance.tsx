import { CheckCircle2 } from 'lucide-react'
import { portfolio } from '../data/mockData'
import StatCard, { Meter } from './StatCard'

/** Completion against plan. The gap between the bar and the mark is the schedule variance. */
export default function ScheduleVarianceCard() {
  const { completion, completionPlan } = portfolio
  const gap = completionPlan - completion
  return (
    <StatCard
      icon={CheckCircle2}
      label="Completion"
      value={`${completion}%`}
      alert={gap > 0}
      note={gap > 0 ? `${gap} points behind plan` : 'On plan'}
    >
      <Meter percent={completion} mark={completionPlan} label={`${completion}% complete, ${completionPlan}% planned`} />
    </StatCard>
  )
}
