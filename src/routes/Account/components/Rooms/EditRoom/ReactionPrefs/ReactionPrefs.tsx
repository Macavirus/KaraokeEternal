import React from 'react'
import Accordion from 'components/Accordion/Accordion'
import InputCheckbox from 'components/InputCheckbox/InputCheckbox'
import type { IRoomPrefs } from 'shared/types'
import styles from '../UserPrefs/UserPrefs.css'

interface ReactionPrefsProps {
  prefs: Partial<IRoomPrefs>
  onChange: (prefs: Partial<IRoomPrefs>) => void
}

const ReactionPrefs = ({ onChange, prefs = {} }: ReactionPrefsProps) => {
  const isSoundEnabled = prefs.reactions?.isSoundEnabled ?? false
  const set = (key: 'isSoundEnabled' | 'isSpicySoundEnabled', val: boolean) => {
    onChange({ ...prefs, reactions: { ...prefs.reactions, [key]: val } })
  }

  return (
    <Accordion
      renderHeading={button => <div className={styles.heading}>{button}</div>}
      heading={(
        <>
          <span aria-hidden='true'>😂</span>
          <div>Reactions</div>
        </>
      )}
    >
      <div className={styles.content}>
        <div>
          <InputCheckbox
            label='Play sounds on player'
            checked={isSoundEnabled}
            onChange={e => set('isSoundEnabled', e.target.checked)}
          />
        </div>
        <div>
          <InputCheckbox
            label='Spicy sound effects'
            checked={prefs.reactions?.isSpicySoundEnabled ?? false}
            disabled={!isSoundEnabled}
            onChange={e => set('isSpicySoundEnabled', e.target.checked)}
          />
        </div>
      </div>
    </Accordion>
  )
}

export default ReactionPrefs
