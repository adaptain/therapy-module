import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function SignUpSuccessPage() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Dziękujemy za rejestrację!</CardTitle>
              <CardDescription>Sprawdź swoją skrzynkę email</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Wysłaliśmy Ci link potwierdzający na podany adres email. Kliknij w link, aby aktywować konto i móc się
                zalogować.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
