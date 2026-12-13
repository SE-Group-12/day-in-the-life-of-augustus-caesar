import { useEffect, useRef } from 'react'

/**
 * Keep a ref that always holds the latest value, so code that finishes later (like a request
 * coming back) can check the current state rather than the state when it started.
 *
 * @template T
 * @param {T} value The value to track.
 * @returns {import('react').MutableRefObject<T>} A ref whose .current is the latest value.
 */
export default function useLatestRef(value) {
  const ref = useRef(value)
  useEffect(() => {
    ref.current = value
  })
  return ref
}
