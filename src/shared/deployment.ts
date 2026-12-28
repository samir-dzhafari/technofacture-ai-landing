export const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === 'true';

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

export function sitePath(path: string) {
	if (!basePath || !path.startsWith('/') || path.startsWith('//')) return path;

	if (path === basePath || path.startsWith(`${basePath}/`)) return path;

	return `${basePath}${path}`;
}

export function normalizePathname(pathname: string) {
	const path =
		basePath && (pathname === basePath || pathname.startsWith(`${basePath}/`))
			? pathname.slice(basePath.length)
			: pathname;

	return path.replace(/\/+$/, '') || '/';
}
