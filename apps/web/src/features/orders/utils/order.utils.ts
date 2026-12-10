const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'medium',
	timeStyle: 'short',
})

export function formatOrderDate(value: string): string {
	return dateFormatter.format(new Date(value))
}

export function formatOrderReference(id: string): string {
	return id.slice(0, 8).toUpperCase()
}
