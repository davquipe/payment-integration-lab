import {
	Headphones,
	Keyboard,
	Mouse,
	Usb,
	Monitor,
	Package,
} from 'lucide-react'

interface ProductVisualProps {
	slug: string
	size?: number
}

export function ProductVisual({ slug, size = 80 }: ProductVisualProps) {
	const iconProps = {
		size,
		strokeWidth: 1,
		'aria-hidden': true,
	} as const

	switch (slug) {
		case 'wireless-headphones':
			return <Headphones {...iconProps} />

		case 'mechanical-keyboard':
			return <Keyboard {...iconProps} />

		case 'wireless-mouse':
			return <Mouse {...iconProps} />

		case 'usb-c-hub':
			return <Usb {...iconProps} />

		case 'monitor-stand':
			return <Monitor {...iconProps} />

		default:
			return <Package {...iconProps} />
	}
}
