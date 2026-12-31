import React from 'react'
import clsx from 'clsx'
import Button from 'components/Button/Button'
import Icon from 'components/Icon/Icon'
import useToggleAnimation from 'lib/useToggleAnimation'
import styles from './ButtonStar.css'

interface ButtonStarProps {
  className?: string
  onClick: (e: React.MouseEvent) => void
  isStarred: boolean
}

const ButtonStar = ({
  className,
  onClick,
  isStarred,
}: ButtonStarProps) => {
  const starAnimation = useToggleAnimation(isStarred, styles.animateStar)

  return (
    <Button
      onClick={onClick}
      className={clsx(styles.container, isStarred && styles.starred, className)}
      aria-label='Bookmark'
      aria-pressed={isStarred}
    >
      <Icon icon={isStarred ? 'BOOKMARK' : 'BOOKMARK_OUTLINE'} className={starAnimation.className} onAnimationEnd={starAnimation.onAnimationEnd} />
    </Button>
  )
}

export default ButtonStar
