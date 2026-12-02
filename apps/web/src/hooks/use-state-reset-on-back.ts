import { useEffect, useState } from 'react';

/**
 * `useState` that goes back to `initial` when the browser restores the page from
 * its back-forward cache, as on Back from the hosted checkout. Use it for a busy
 * flag set before `window.location.href = url`: a plain `useState` comes back
 * still busy, leaving the button disabled until a reload.
 */
export function useStateResetOnBack<T>(initial: T) {
	const state = useState(initial);
	const [, setValue] = state;

	useEffect(() => {
		const resetOnRestore = (event: PageTransitionEvent) => {
			if (event.persisted) {
				setValue(initial);
			}
		};

		window.addEventListener('pageshow', resetOnRestore);

		return () => window.removeEventListener('pageshow', resetOnRestore);
	}, [initial, setValue]);

	return state;
}
