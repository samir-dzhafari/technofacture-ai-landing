import {getImageProps} from 'next/image';

import {isStaticPreview, sitePath} from './deployment';

export default function BrandBackground() {
	const common = {
		alt: '',
		fill: true,
		loading: 'lazy' as const,
		quality: 75,
		sizes: '(max-width: 1680px) 100vw, 1680px',
	};
	const format = isStaticPreview || process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true' ? 'webp' : 'png';
	const {props: desktop} = getImageProps({...common, src: sitePath(`/images/brand-glow/desktop.${format}`)});
	const {props: tablet} = getImageProps({...common, src: sitePath(`/images/brand-glow/tablet.${format}`)});
	const {props: mobile} = getImageProps({...common, src: sitePath(`/images/brand-glow/mobile.${format}`)});

	return (
		<picture
			aria-hidden="true"
			className="brandBackground"
		>
			<source
				media="(max-width: 767.98px)"
				sizes={mobile.sizes}
				srcSet={mobile.srcSet}
			/>
			<source
				media="(max-width: 1919.98px)"
				sizes={tablet.sizes}
				srcSet={tablet.srcSet}
			/>
			<img
				{...desktop}
				alt=""
			/>
		</picture>
	);
}
