"use client"
import {
  FieldError,
  FieldValues,
  FormProvider,
  useForm,
  useFormContext,
} from "react-hook-form"
import { Button } from '@/components/atoms/Button/Button';
import { zodResolver } from "@hookform/resolvers/zod"
import { LabeledInput } from '@/components/cells/LabeledInput/LabeledInput';
import { registerFormSchema, RegisterFormData } from "./schema"
import { signup } from "@/lib/data/customer"
import { useState } from "react"
import { Container } from "@medusajs/ui"
import Link from "next/link"
import { PasswordValidator } from "@/components/cells/PasswordValidator/PasswordValidator"
import { toast } from "@/lib/helpers/toast"
import { useT } from "@/i18n/I18nProvider"
import { IS_AGENTS_SITE } from "@/lib/site"

export const RegisterForm = () => {
  const methods = useForm<RegisterFormData>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      phone: "",
      email: "",
      password: "",
      companyName: "",
    },
  })

  return (
    <FormProvider {...methods}>
      <Form />
    </FormProvider>
  )
}

const Form = () => {
  const t = useT()
  const [passwordError, setPasswordError] = useState({
    isValid: false,
    lower: false,
    upper: false,
    "8chars": false,
    symbolOrDigit: false,
  })

  const {
    handleSubmit,
    register,
    watch,
    formState: { errors, isSubmitting },
  } = useFormContext<RegisterFormData>()

  const submit = async (data: RegisterFormData) => {
    if (!passwordError.isValid) {
      return
    }
    if (IS_AGENTS_SITE && !data.companyName?.trim()) {
      toast.error({ title: t("register.companyRequired") })
      return
    }

    const formData = new FormData()
    formData.append("email", data.email)
    formData.append("password", data.password)
    formData.append("first_name", data.firstName)
    formData.append("last_name", data.lastName)
    formData.append("phone", data.phone)
    if (IS_AGENTS_SITE) formData.append("company_name", data.companyName?.trim() ?? "")

    const res = await signup(formData)

    if (res && !res?.id) {

      // Temporary solution. Check also for status code when it's fixed by backend
      const errorMessage = res.toLowerCase().includes('error: identity with email already exists') ? t("register.emailTaken") : res
      toast.error({ title: errorMessage})
    }
  }

  return (
    <main className="container" data-testid="register-page">
      <Container className="border max-w-xl mx-auto mt-8 p-4" data-testid="register-form-container">
        <h1 className="heading-md text-primary uppercase mb-4">
          {IS_AGENTS_SITE ? t("register.titleAgency") : t("register.title")}
        </h1>
        {IS_AGENTS_SITE ? <p className="label-md text-secondary mb-6">{t("register.agencyIntro")}</p> : <div className="mb-4" />}
        <form onSubmit={handleSubmit(submit)} data-testid="register-form">
          {IS_AGENTS_SITE ? (
            <LabeledInput
              className="mb-4"
              label={t("register.companyName")}
              placeholder={t("register.companyPlaceholder")}
              error={errors.companyName as FieldError}
              data-testid="register-company-input"
              {...register("companyName")}
            />
          ) : null}
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <LabeledInput
              className="md:w-1/2"
              label={t("register.firstName")}
              placeholder={t("register.firstNamePlaceholder")}
              error={errors.firstName as FieldError}
              data-testid="register-first-name-input"
              {...register("firstName")}
            />
            <LabeledInput
              className="md:w-1/2"
              label={t("register.lastName")}
              placeholder={t("register.lastNamePlaceholder")}
              error={errors.lastName as FieldError}
              data-testid="register-last-name-input"
              {...register("lastName")}
            />
          </div>
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <LabeledInput
              className="md:w-1/2"
              label={t("register.email")}
              placeholder={t("register.emailPlaceholder")}
              error={errors.email as FieldError}
              data-testid="register-email-input"
              {...register("email")}
            />
            <LabeledInput
              className="md:w-1/2"
              label={t("register.phone")}
              placeholder={t("register.phonePlaceholder")}
              error={errors.phone as FieldError}
              data-testid="register-phone-input"
              {...register("phone")}
            />
          </div>
          <div>
            <LabeledInput
              className="mb-4"
              label={t("register.password")}
              placeholder={t("register.passwordPlaceholder")}
              type="password"
              error={errors.password as FieldError}
              data-testid="register-password-input"
              {...register("password")}
            />
            <PasswordValidator
              password={watch("password")}
              setError={setPasswordError}
            />
          </div>

          <Button
            className="w-full flex justify-center mt-8 uppercase"
            disabled={isSubmitting}
            loading={isSubmitting}
            data-testid="register-submit-button"
          >
            {IS_AGENTS_SITE ? t("register.submitAgency") : t("register.submit")}
          </Button>
        </form>
      </Container>
      <Container className="border max-w-xl mx-auto mt-8 p-4">
        <h2 className="heading-md text-primary uppercase mb-8">
          {t("register.haveAccount")}
        </h2>
        <Link href="/login" data-testid="register-login-link">
          <Button
            variant="tonal"
            className="w-full flex justify-center mt-8 uppercase"
          >
            {t("register.login")}
          </Button>
        </Link>
      </Container>
    </main>
  )
}
