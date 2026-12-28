import {ImageResponse} from 'next/og';

export const alt = 'ИИ без иллюзий — 2027. Диагностика бизнеса от Технофактуры';
export const size = {width: 1200, height: 630};
export const contentType = 'image/png';
export default function Image() {
	return new ImageResponse(
		<div
			style={{
				background: '#15171e',
				color: 'white',
				display: 'flex',
				flexDirection: 'column',
				padding: 70,
				width: '100%',
				height: '100%',
				justifyContent: 'space-between',
			}}
		>
			<div style={{fontSize: 28}}>Технофактура / 2027</div>
			<div style={{fontSize: 90, lineHeight: 1}}>ИИ без иллюзий</div>
			<div style={{fontSize: 32, color: '#ff5f5f'}}>Как на самом деле устроен ИИ в вашей компании?</div>
		</div>,
		size,
	);
}
