# Guía de Git y GitHub

Comandos básicos para sincronizar este proyecto entre GitHub y tu PC. Ejecuta los comandos en PowerShell desde la carpeta del proyecto.

## 1. Abrir la carpeta del proyecto

```powershell
cd "D:\ESCRITORIO\lotez-26-10-2026"
```

## 2. Clonar el proyecto por primera vez

Clonar descarga el repositorio a tu PC. No sube archivos.

```powershell
git clone https://github.com/elvisdelaguila/AppTerrenos.git
cd AppTerrenos
```

Ejecuta `git clone` desde la carpeta donde quieras crear la carpeta `AppTerrenos`.

## 3. Revisar el estado y la rama actual

```powershell
git status
git branch --show-current
```

`git status` muestra los cambios locales y `git branch --show-current` indica la rama activa. Antes de sincronizar o subir, confirma que estás en la rama esperada, por ejemplo `master`.

## 4. Descargar cambios de GitHub a tu PC

Si no tienes cambios locales sin guardar:

```powershell
git pull origin master
```

Este comando descarga e integra los cambios de `master` de GitHub en la rama actual. No sube tus cambios.

## 5. Guardar y subir tus cambios de la PC a GitHub

Primero revisa qué archivos cambiaron:

```powershell
git status
```

Para subir un archivo específico:

```powershell
git add screens/ImpresionLotesScreen.tsx
git commit -m "Describe brevemente el cambio"
git push origin master
```

- `git add` selecciona los cambios que entrarán en el commit.
- `git commit` guarda esos cambios en el historial local.
- `git push` publica tus commits en GitHub.

Para seleccionar todos los archivos rastreados que tengan cambios, usa `git add -u` en vez del `git add` específico. Para incluir también archivos nuevos sin seguimiento, usa `git add -A`. Revisa `git status` antes de confirmar para evitar subir archivos que no quieras compartir.

## 6. Integrar cambios de otra persona antes de subir

Guarda tus cambios en un commit primero. Estando en `master`, descarga e integra los commits remotos con rebase:

```powershell
git pull --rebase origin master
git push origin master
```

Si el `push` es rechazado porque alguien publicó cambios mientras tanto, vuelve a ejecutar ambos comandos.

### Resolver conflictos durante un rebase

Git indicará qué archivos tienen conflictos. Abre cada archivo y resuelve los bloques marcados por Git (`<<<<<<<`, `=======` y `>>>>>>>`), conservando el contenido correcto. Después:

```powershell
git add archivo-con-conflicto
git rebase --continue
```

Repite la resolución si Git señala otros conflictos. Cuando termine el rebase:

```powershell
git push origin master
```

Para cancelar el rebase y volver al estado anterior:

```powershell
git rebase --abort
```

## 7. Integrar cambios usando merge

`merge` combina los commits remotos con tu rama local y conserva ambas historias. Si las ramas divergieron, puede crear un commit de combinación. Estando en `master`:

```powershell
git fetch origin
git merge origin/master
git push origin master
```

Si el merge presenta conflictos, resuélvelos en los archivos indicados y luego:

```powershell
git add archivo-con-conflicto
git merge --continue
git push origin master
```

## Importante

- `git fetch origin` descarga información de GitHub, pero no integra los cambios en tu rama local. Para integrarlos, usa `git pull`, `git merge` o `git rebase`.
- En una rama compartida, acuerda con tu equipo si usarán `merge` o `rebase` para integrar cambios.
- No uses `git push --force` en una rama compartida: podrías sobrescribir commits de otras personas.
- Antes de `git add .` o `git add -A`, revisa `git status` para comprobar qué archivos se incluirán.
