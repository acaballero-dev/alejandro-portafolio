# ¿Se lee igual de izquierda a derecha?
def es_palindromo(texto):
    vocales = str.maketrans("áéíóúü", "aeiouu")
    texto = texto.casefold().translate(vocales)
    letras = "".join(c for c in texto if c.isalnum())
    return bool(letras) and letras == letras[::-1]


palabra = input("Escribe una palabra o frase: ")

if es_palindromo(palabra):
    print("Es un palíndromo.")
else:
    print("Se lee distinto al revés.")
