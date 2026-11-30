import './BrandMark.css'
import Icon from './Icon'

function BrandMark({ variant = 'sidebar' }) {
  return (
    <div className={`brand-mark brand-mark--${variant}`}>
      <span className="brand-mark-icon">
        <Icon name="car-sm" />
      </span>
      <span className="brand-mark-name">Atoloan Dealer Hub</span>
    </div>
  )
}

export default BrandMark
