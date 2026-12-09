namespace AppTerrenos.BLL.Exceptions;

public class OperacionDuplicadaException : Exception
{
    public string MetodoPago { get; }
    public string NumeroOperacion { get; }

    public OperacionDuplicadaException(string metodoPago, string numeroOperacion, string message)
        : base(message)
    {
        MetodoPago = metodoPago;
        NumeroOperacion = numeroOperacion;
    }
}

public class CajaCerradaException : Exception
{
    public CajaCerradaException(string message) : base(message) { }
}

public class EntidadNoEncontradaException : Exception
{
    public EntidadNoEncontradaException(string message) : base(message) { }
}

public class ReglaNegocioException : Exception
{
    public ReglaNegocioException(string message) : base(message) { }
}
