import * as yup from 'yup'

export const loginSchema = yup.object({
	email: yup
		.string()
		.trim()
		.email('Enter a valid email address')
		.max(254)
		.required('Email is required'),

	password: yup
		.string()
		.min(12, 'Use at least 12 characters')
		.max(128)
		.required('Password is required'),
})

export const registerSchema = loginSchema.shape({
	name: yup
		.string()
		.trim()
		.min(2, 'Use at least 2 characters')
		.max(100)
		.required('Name is required'),

	confirmPassword: yup
		.string()
		.oneOf([yup.ref('password')], 'Passwords do not match')
		.required('Confirm your password'),
})

export type LoginFormValues = yup.InferType<typeof loginSchema>

export type RegisterFormValues = yup.InferType<typeof registerSchema>
