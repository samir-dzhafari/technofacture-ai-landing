'use client';
import {useEffect, useRef, useState} from 'react';

type CaptchaApi = {
	render: (container: HTMLElement, options: {sitekey: string; hl: 'ru'; callback: (token: string) => void}) => number;
	destroy: (id: number) => void;
	subscribe: (id: number, event: string, callback: () => void) => () => void;
};
declare global {
	interface Window {
		smartCaptcha?: CaptchaApi;
	}
}
let scriptReady: Promise<void> | undefined;
function loadWidget() {
	scriptReady ??= new Promise<void>((resolve, reject) => {
		if (window.smartCaptcha) {
			resolve();

			return;
		}
		const script = document.createElement('script');
		script.src = 'https://smartcaptcha.cloud.yandex.ru/captcha.js?render=onload';
		script.async = true;
		script.onload = () => resolve();
		script.onerror = () => {
			scriptReady = undefined;
			reject(new Error('Captcha unavailable'));
		};
		document.head.append(script);
	});

	return scriptReady;
}
export default function Captcha({onToken}: {onToken: (token: string) => void}) {
	const container = useRef<HTMLDivElement>(null);
	const [error, setError] = useState(false);
	useEffect(() => {
		const sitekey = process.env.NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY;

		if (!sitekey) return;
		let disposed = false;
		let widget: number | undefined;
		let unsubscribe: (() => void) | undefined;
		void loadWidget()
			.then(() => {
				if (disposed || !container.current || !window.smartCaptcha) return;
				widget = window.smartCaptcha.render(container.current, {sitekey, hl: 'ru', callback: onToken});
				unsubscribe = window.smartCaptcha.subscribe(widget, 'token-expired', () => onToken(''));
			})
			.catch(() => setError(true));

		return () => {
			disposed = true;
			unsubscribe?.();

			if (widget !== undefined) window.smartCaptcha?.destroy(widget);
			onToken('');
		};
	}, [onToken]);

	if (!process.env.NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY) return null;

	return (
		<div>
			<div ref={container} />
			{error && <p role="alert">Не удалось загрузить защиту формы. Проверьте соединение и обновите страницу.</p>}
		</div>
	);
}
