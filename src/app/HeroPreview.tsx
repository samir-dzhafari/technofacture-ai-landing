import Image from 'next/image';

import styles from './page.module.scss';

export default function HeroPreview() {
	return (
		<figure
			aria-hidden="true"
			className={styles.heroVisual}
		>
			<Image
				alt=""
				className={styles.heroImage}
				fetchPriority="high"
				height={1200}
				loading="eager"
				quality={75}
				sizes="(max-width: 600px) calc(100vw - 40px), (max-width: 900px) 500px, (max-width: 1680px) 38vw, 560px"
				src="/images/ai-business-system.webp"
				width={1200}
			/>
		</figure>
	);
}
