texto = input("Escribe una frase: ").casefold()

for vocal in "aeiou":
    veces = texto.count(vocal)
    print(f"{vocal} → {veces}")
