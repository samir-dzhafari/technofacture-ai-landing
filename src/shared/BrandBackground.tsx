import {getImageProps} from 'next/image';

export default function BrandBackground() {
	const common = {
		alt: '',
		fill: true,
		loading: 'lazy' as const,
		quality: 75,
		sizes: '(max-width: 1680px) 100vw, 1680px',
	};
	const {props: desktop} = getImageProps({...common, src: '/images/brand-glow/desktop.png'});
	const {props: tablet} = getImageProps({...common, src: '/images/brand-glow/tablet.png'});
	const {props: mobile} = getImageProps({...common, src: '/images/brand-glow/mobile.png'});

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
