import React from 'react'
import './ui-components.css'

export function PageHeader({ title, subtitle, eyebrow, action, as: Element = 'header', id, className = '' }) {
  return (
    <Element className={`ae-ui-page-header ${className}`.trim()} aria-labelledby={id}>
      <div className="ae-ui-page-header-copy">
        {eyebrow && <span className="ae-ui-eyebrow">{eyebrow}</span>}
        <h1 id={id}>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="ae-ui-page-header-action">{action}</div>}
    </Element>
  )
}

export function Card({ as: Element = 'section', className = '', children, ...props }) {
  return <Element className={`ae-ui-card ${className}`.trim()} {...props}>{children}</Element>
}

export function Button({ as: Element = 'button', variant = 'primary', className = '', children, ...props }) {
  return (
    <Element
      className={`ae-ui-button ae-ui-button-${variant} ${className}`.trim()}
      {...(Element === 'button' ? { type: 'button' } : {})}
      {...props}
    >
      {children}
    </Element>
  )
}

export function StatsStrip({ items = [], label = 'Summary statistics', className = '' }) {
  return (
    <div className={`ae-ui-stats-strip ${className}`.trim()} role="group" aria-label={label}>
      {items.map(({ value, label: itemLabel }, index) => (
        <div className="ae-ui-stat" key={`${itemLabel}-${index}`}>
          <strong>{value}</strong>
          <span>{itemLabel}</span>
        </div>
      ))}
    </div>
  )
}

export function TableList({ as: Element = 'div', className = '', children, ...props }) {
  return <Element className={`ae-ui-table-list ${className}`.trim()} {...props}>{children}</Element>
}

export function Badge({ className = '', children, ...props }) {
  return <span className={`ae-ui-badge ${className}`.trim()} {...props}>{children}</span>
}
